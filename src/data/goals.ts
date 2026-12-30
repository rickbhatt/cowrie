import { newId } from "@/db/id";
import { SETTING_KEYS } from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/goals.mutations";
import * as settingMutations from "@/db/mutations/settings.mutations";
import { getCycleForDate } from "@/db/queries/cycles.queries";
import * as queries from "@/db/queries/goals.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { toCalendarDate } from "@/domain/dates";
import {
  cycleSavings,
  defaultCountsFrom,
  finishedInPause,
  goalProgress,
  goalTrack,
  projectFinish,
  savingsPace,
  targetPlan,
} from "@/domain/goals";
import { isCategoryColor } from "@/theme/categories";
import { isCategoryIcon } from "@/theme/category-icons";
import type {
  CalendarDate,
  DataTable,
  Executor,
  Goal,
  GoalCycleRow,
  GoalDepositInput,
  GoalEntry,
  GoalFields,
  GoalView,
  Paise,
} from "@/types";

import { readCycleList } from "./cycle-list";
import { getDatabase, write } from "./database";
import { assertAmount, assertDate, cleanNote, NotFoundError } from "./errors";
import { fillsGoals, readPersonalLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/*
 * Savings goals (see `src/domain/goals.ts` for how progress is counted). A goal belongs to
 * the local user, not to a ledger: it shows the same whichever ledger is active, and is
 * never shared. Only the user's Personal ledger fills goals automatically: every finished
 * Personal cycle from a goal's `countsFrom` on counts toward it until it's marked achieved.
 * With Cycles or Income off on Personal, goals keep the savings counted so far but nothing is
 * added, and there's no pace or projection; cycles that finish meanwhile never count.
 * Money from any other ledger goes in by hand. A goal can override one cycle's amount for
 * itself (a `cycle` entry, one per goal and cycle) and take manual deposits and withdrawals
 * (`manual` entries). One goal can be pinned to Home; the pin is a setting, cleared when the
 * goal is deleted or achieved.
 * Marking a goal achieved closes it: its fields, cycle amounts and money stay as they are
 * until it's reopened (`unmarkGoalAchieved`). It can still be deleted.
 */

/** What goal views read: any change here can move a goal's progress. */
const GOAL_TABLES: readonly DataTable[] = [
  "goals",
  "goal_entries",
  "cycles",
  "expenses",
  "incomes",
  "ledgers",
  "settings",
];

// ── Validation ──────────────────────────────────────────────────────────────────────────

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new RangeError("A goal needs a name");
  return trimmed;
}

function assertWholePaise(amountPaise: Paise, what: string): void {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError(
      `${what} must be a whole number of paise, got ${amountPaise}`,
    );
  }
}

function assertStarting(startingPaise: Paise): void {
  assertWholePaise(startingPaise, "Starting amount");
  if (startingPaise < 0) {
    throw new RangeError(
      `Starting amount can't be negative, got ${startingPaise}`,
    );
  }
}

function assertDeposit(amountPaise: Paise): void {
  assertWholePaise(amountPaise, "A deposit or withdrawal");
  if (amountPaise === 0) {
    throw new RangeError("A deposit or withdrawal can't be ₹0");
  }
}

/** Validates and cleans the fields a goal sheet sends; undefined fields are left out. */
function cleanFields(fields: Partial<GoalFields>): Partial<GoalFields> {
  const values = { ...fields };
  if (values.name !== undefined) values.name = cleanName(values.name);
  if (values.icon !== undefined && !isCategoryIcon(values.icon)) {
    throw new RangeError(`Unknown goal icon ${values.icon}`);
  }
  if (values.color !== undefined && !isCategoryColor(values.color)) {
    throw new RangeError(`Unknown goal colour ${values.color}`);
  }
  if (values.targetPaise !== undefined) assertAmount(values.targetPaise);
  if (values.targetDate != null) assertDate(values.targetDate);
  if (values.startingPaise !== undefined) assertStarting(values.startingPaise);
  if (values.countsFrom !== undefined) assertDate(values.countsFrom);
  return values;
}

/** A live goal of the local user, or a NotFoundError. */
function liveGoal(tx: Executor, id: string): Goal {
  const goal = queries.getGoal(tx, id);
  if (!goal || goal.deletedAt || goal.createdBy !== getSession(tx).userId) {
    throw new NotFoundError("Goal", id);
  }
  return goal;
}

/** A live goal that isn't achieved; an achieved goal is closed until it's reopened. */
function openGoal(tx: Executor, id: string): Goal {
  const goal = liveGoal(tx, id);
  if (goal.achievedAt) {
    throw new RangeError(
      "An achieved goal can't be changed until it's reopened",
    );
  }
  return goal;
}

/** A live manual entry of a live, open goal, or a NotFoundError (RangeError if achieved). */
function liveDeposit(tx: Executor, id: string): GoalEntry {
  const entry = queries.getGoalEntry(tx, id);
  if (!entry || entry.deletedAt || entry.kind !== "manual") {
    throw new NotFoundError("Goal deposit", id);
  }
  openGoal(tx, entry.goalId);
  return entry;
}

// ── Pinned goal ─────────────────────────────────────────────────────────────────────────

/** The pinned goal's id, if it's still a live, active goal. */
function readPinnedGoalId(db: Executor): string | undefined {
  const id = getSetting(db, SETTING_KEYS.pinnedGoalId);
  if (!id) return undefined;
  const goal = queries.getGoal(db, id);
  return goal && !goal.deletedAt && !goal.achievedAt ? id : undefined;
}

/** Removes the pin if it's on `goalId`. */
function unpinIfPinned(tx: Executor, goalId: string): void {
  const key = SETTING_KEYS.pinnedGoalId;
  if (getSetting(tx, key) === goalId) settingMutations.deleteSetting(tx, key);
}

// ── Reads ───────────────────────────────────────────────────────────────────────────────

/**
 * Everything goal views share: the Personal ledger's cycles with totals (without those that
 * finished while goals weren't being filled), the pace, today's cycle, the pin. While Personal isn't filling goals there's no pace and no running cycle.
 */
function readGoalContext(db: Executor, today: CalendarDate) {
  const personal = readPersonalLedger(db);
  const fills = fillsGoals(personal);
  const items = readCycleList(db, today, undefined, personal.id).filter(
    (item) => !finishedInPause(item.cycle, personal.goalPauses),
  );
  const cycles: GoalCycleRow[] = items.map((item) => ({
    ...item.cycle,
    incomePaise: item.incomePaise,
    spentPaise: item.spentPaise,
  }));
  return {
    cycles,
    current: fills ? cycles.find((_, i) => items[i].isCurrent) : undefined,
    monthDay: personal.cycleStartDay,
    pace: fills ? savingsPace(cycles, today) : null,
    pinnedId: readPinnedGoalId(db),
  };
}

function buildView(
  goal: Goal,
  entries: readonly GoalEntry[],
  context: ReturnType<typeof readGoalContext>,
  today: CalendarDate,
): GoalView {
  const achievedOn = goal.achievedAt ? toCalendarDate(goal.achievedAt) : null;
  const input = {
    targetPaise: goal.targetPaise,
    targetDate: goal.targetDate,
    startingPaise: goal.startingPaise,
    countsFrom: goal.countsFrom,
    achievedOn,
  };
  const progress = goalProgress(input, context.cycles, entries, today);
  const { current, monthDay, pace } = context;
  const running =
    current && !achievedOn && current.startDate >= goal.countsFrom
      ? { cycle: current, savedSoFarPaise: cycleSavings(current) }
      : null;
  const finish = current
    ? projectFinish(input, progress.remainingPaise, pace, current, monthDay)
    : null;
  return {
    goal,
    achievedOn,
    isPinned: context.pinnedId === goal.id,
    progress,
    deposits: entries.filter((entry) => entry.kind === "manual"),
    pace,
    plan: current
      ? targetPlan(input, progress.remainingPaise, current, monthDay)
      : null,
    finish,
    track: finish ? goalTrack(input, finish) : null,
    running,
  };
}

function readGoals(db: Executor, today: CalendarDate): GoalView[] {
  const { userId } = getSession(db);
  const goals = queries.listGoals(db, userId);
  if (goals.length === 0) return [];
  const context = readGoalContext(db, today);
  const entriesByGoal = new Map<string, GoalEntry[]>();
  for (const entry of queries.listUserGoalEntries(db, userId)) {
    const list = entriesByGoal.get(entry.goalId) ?? [];
    list.push(entry);
    entriesByGoal.set(entry.goalId, list);
  }
  return goals.map((goal) =>
    buildView(goal, entriesByGoal.get(goal.id) ?? [], context, today),
  );
}

function readGoal(
  db: Executor,
  id: string,
  today: CalendarDate,
): GoalView | undefined {
  const goal = queries.getGoal(db, id);
  if (!goal || goal.deletedAt || goal.createdBy !== getSession(db).userId) {
    return undefined;
  }
  return buildView(
    goal,
    queries.listGoalEntries(db, id),
    readGoalContext(db, today),
    today,
  );
}

function readPinnedGoal(
  db: Executor,
  today: CalendarDate,
): GoalView | undefined {
  const id = readPinnedGoalId(db);
  return id ? readGoal(db, id, today) : undefined;
}

/** The local user's goals in display order (achieved ones included), with progress. */
export function getGoals(today: CalendarDate): GoalView[] {
  assertDate(today);
  return readGoals(getDatabase(), today);
}

/** One live goal with its progress, or undefined if it's deleted or doesn't exist. */
export function getGoal(id: string, today: CalendarDate): GoalView | undefined {
  assertDate(today);
  return readGoal(getDatabase(), id, today);
}

/** The goal pinned to Home, if any. */
export function getPinnedGoal(today: CalendarDate): GoalView | undefined {
  assertDate(today);
  return readPinnedGoal(getDatabase(), today);
}

/** `getGoals`, live. Pass `useToday()`. */
export function useGoals(today: CalendarDate): GoalView[] {
  return useLiveQuery(GOAL_TABLES, (db) => readGoals(db, today), [today]);
}

/** `getGoal`, live. */
export function useGoal(
  id: string | undefined,
  today: CalendarDate,
): GoalView | undefined {
  return useLiveQuery(
    GOAL_TABLES,
    (db) => (id ? readGoal(db, id, today) : undefined),
    [id, today],
  );
}

/**
 * Active goals whose progress is at or past the target but that haven't been told yet
 * (`targetReachedAt` unset). Once marked with `markGoalsTargetReached` they never come back,
 * even if progress drops under the target and reaches it again.
 */
function readNewlyReached(db: Executor, today: CalendarDate): GoalView[] {
  return readGoals(db, today).filter(
    (view) =>
      !view.achievedOn && view.progress.reached && !view.goal.targetReachedAt,
  );
}

/** `readNewlyReached`, live. The app's goal-reached keeper watches this. */
export function useNewlyReachedGoals(today: CalendarDate): GoalView[] {
  return useLiveQuery(GOAL_TABLES, (db) => readNewlyReached(db, today), [
    today,
  ]);
}

/** `getPinnedGoal`, live: Home shows its card only while this is defined. */
export function usePinnedGoal(today: CalendarDate): GoalView | undefined {
  return useLiveQuery(GOAL_TABLES, (db) => readPinnedGoal(db, today), [today]);
}

// ── Goal writes ─────────────────────────────────────────────────────────────────────────

/**
 * Adds a goal at the end of the list. Without `countsFrom`, the first cycle that counts is
 * the one running on `today` (it counts once it finishes). Returns its id.
 */
export function addGoal(fields: GoalFields, today: CalendarDate): string {
  assertDate(today);
  const values = cleanFields(fields) as GoalFields;
  const id = newId();
  write(["goals"], (tx) => {
    const { userId } = getSession(tx);
    const personalId = readPersonalLedger(tx).id;
    const cycles = readCycleList(tx, today, undefined, personalId).map(
      (i) => i.cycle,
    );
    mutations.insertGoal(tx, {
      id,
      createdBy: userId,
      name: values.name,
      icon: values.icon,
      color: values.color,
      targetPaise: values.targetPaise,
      targetDate: values.targetDate ?? null,
      startingPaise: values.startingPaise ?? 0,
      countsFrom: values.countsFrom ?? defaultCountsFrom(cycles, today),
      sortOrder: queries.nextGoalSortOrder(tx, userId),
    });
    // Already at the target when created (a big starting amount, or an early first
    // cycle): there's nothing to tell, so it's marked as told.
    if (readGoal(tx, id, today)?.progress.reached) {
      mutations.updateGoal(tx, id, { targetReachedAt: new Date() });
    }
  });
  return id;
}

/**
 * Edits a goal's name, look, target, target date, starting amount or first cycle. Not for
 * an achieved goal (a RangeError).
 */
export function updateGoal(id: string, changes: Partial<GoalFields>): void {
  const values = cleanFields(changes);
  write(["goals"], (tx) => {
    openGoal(tx, id);
    mutations.updateGoal(tx, id, values);
  });
}

/**
 * Soft-deletes a goal and its entries, and unpins it. The screen confirms first; there's
 * no Undo.
 */
export function deleteGoal(id: string): void {
  write(["goals", "goal_entries", "settings"], (tx) => {
    liveGoal(tx, id);
    mutations.softDeleteGoal(tx, id);
    unpinIfPinned(tx, id);
  });
}

/**
 * Soft-deletes several goals with their entries, all or none (a NotFoundError for any id
 * that isn't a live goal), and unpins any of them. The screen confirms first; no Undo.
 */
export function deleteGoals(ids: readonly string[]): void {
  if (ids.length === 0) return;
  write(["goals", "goal_entries", "settings"], (tx) => {
    for (const id of ids) {
      liveGoal(tx, id);
      mutations.softDeleteGoal(tx, id);
      unpinIfPinned(tx, id);
    }
  });
}

/**
 * Saves a new order: `ids` from top to bottom. Live goals left out follow in their current
 * order.
 */
export function reorderGoals(ids: readonly string[]): void {
  write(["goals"], (tx) => {
    const current = queries.listGoals(tx, getSession(tx).userId);
    const known = new Set(current.map((goal) => goal.id));
    for (const id of ids) {
      if (!known.has(id)) throw new NotFoundError("Goal", id);
    }
    const listed = new Set(ids);
    const order = [
      ...ids,
      ...current.map((goal) => goal.id).filter((id) => !listed.has(id)),
    ];
    order.forEach((id, sortOrder) => {
      mutations.updateGoal(tx, id, { sortOrder });
    });
  });
}

/**
 * "Mark as achieved": closes the goal. It stops counting cycles that finish from this day
 * on, moves to Achieved and is unpinned, and its amounts can't change until it's reopened.
 * Marking it again keeps the first day.
 */
export function markGoalAchieved(id: string, at: Date = new Date()): void {
  write(["goals", "settings"], (tx) => {
    const goal = liveGoal(tx, id);
    if (!goal.achievedAt) mutations.updateGoal(tx, id, { achievedAt: at });
    unpinIfPinned(tx, id);
  });
}

/**
 * Records that these goals reached their target and the user was told (a notification, or
 * the celebration on the goal's screen), so it's told once per goal. Goals already marked,
 * deleted or of another user are skipped.
 */
export function markGoalsTargetReached(
  ids: readonly string[],
  at: Date = new Date(),
): void {
  if (ids.length === 0) return;
  write(["goals"], (tx) => {
    const { userId } = getSession(tx);
    for (const id of ids) {
      const goal = queries.getGoal(tx, id);
      if (!goal || goal.deletedAt || goal.createdBy !== userId) continue;
      if (!goal.targetReachedAt) {
        mutations.updateGoal(tx, id, { targetReachedAt: at });
      }
    }
  });
}

/**
 * "Reopen goal", undoing "Mark as achieved": the goal is active (and can change) again and counts every finished cycle from
 * its `countsFrom` on, including those that finished while it was achieved. It stays
 * unpinned. Does nothing for a goal that isn't achieved.
 */
export function unmarkGoalAchieved(id: string): void {
  write(["goals"], (tx) => {
    const goal = liveGoal(tx, id);
    if (goal.achievedAt) mutations.updateGoal(tx, id, { achievedAt: null });
  });
}

/** Pins a goal to Home, replacing any pinned goal. Achieved goals can't be pinned. */
export function pinGoal(id: string): void {
  write(["settings"], (tx) => {
    const goal = liveGoal(tx, id);
    if (goal.achievedAt) {
      throw new RangeError("An achieved goal can't be pinned");
    }
    settingMutations.setSetting(tx, SETTING_KEYS.pinnedGoalId, id);
  });
}

/** Removes the pinned goal from Home. */
export function unpinGoal(): void {
  write(["settings"], (tx) => {
    settingMutations.deleteSetting(tx, SETTING_KEYS.pinnedGoalId);
  });
}

// ── Cycle overrides ─────────────────────────────────────────────────────────────────────

/**
 * Sets what one cycle counts for this goal only (₹0 and negative amounts allowed); other
 * goals keep the live amount. The cycle is a Personal one, named by its start date. Replaces the goal's
 * earlier amount for that cycle. Not for an achieved goal (a RangeError).
 */
export function setGoalCycleAmount(
  goalId: string,
  cycleStart: CalendarDate,
  amountPaise: Paise,
): void {
  assertDate(cycleStart);
  assertWholePaise(amountPaise, "A cycle's amount");
  write(["goal_entries"], (tx) => {
    openGoal(tx, goalId);
    const personalId = readPersonalLedger(tx).id;
    if (getCycleForDate(tx, personalId, cycleStart)?.startDate !== cycleStart) {
      throw new NotFoundError("Cycle starting", cycleStart);
    }
    const existing = queries.getCycleOverride(tx, goalId, cycleStart);
    if (existing) {
      mutations.updateGoalEntry(tx, existing.id, { amountPaise });
      return;
    }
    mutations.insertGoalEntry(tx, {
      id: newId(),
      goalId,
      kind: "cycle",
      date: cycleStart,
      amountPaise,
      createdBy: getSession(tx).userId,
    });
  });
}

/**
 * Puts a cycle back to its live amount for this goal. Does nothing if it wasn't changed.
 * Not for an achieved goal (a RangeError).
 */
export function clearGoalCycleAmount(
  goalId: string,
  cycleStart: CalendarDate,
): void {
  assertDate(cycleStart);
  write(["goal_entries"], (tx) => {
    openGoal(tx, goalId);
    // Normally one; clear any duplicates a restore merge left too.
    let existing = queries.getCycleOverride(tx, goalId, cycleStart);
    while (existing) {
      mutations.softDeleteGoalEntry(tx, existing.id);
      existing = queries.getCycleOverride(tx, goalId, cycleStart);
    }
  });
}

// ── Manual deposits and withdrawals ─────────────────────────────────────────────────────

/**
 * Adds a deposit (positive) or withdrawal (negative) to a goal. Returns its id. Not for an
 * achieved goal (a RangeError).
 */
export function addGoalEntry(goalId: string, input: GoalDepositInput): string {
  assertDeposit(input.amountPaise);
  assertDate(input.date);
  const id = newId();
  write(["goal_entries"], (tx) => {
    openGoal(tx, goalId);
    mutations.insertGoalEntry(tx, {
      id,
      goalId,
      kind: "manual",
      date: input.date,
      amountPaise: input.amountPaise,
      note: cleanNote(input.note),
      createdBy: getSession(tx).userId,
    });
  });
  return id;
}

/** Edits a deposit or withdrawal. Cycle amounts change with `setGoalCycleAmount`. */
export function updateGoalEntry(
  id: string,
  changes: Partial<GoalDepositInput>,
): void {
  if (changes.amountPaise !== undefined) assertDeposit(changes.amountPaise);
  if (changes.date !== undefined) assertDate(changes.date);
  const { note, ...rest } = changes;
  const values = note === undefined ? rest : { ...rest, note: cleanNote(note) };
  write(["goal_entries"], (tx) => {
    liveDeposit(tx, id);
    mutations.updateGoalEntry(tx, id, values);
  });
}

/** Soft-deletes a deposit or withdrawal. The screen confirms first; there's no Undo. */
export function deleteGoalEntry(id: string): void {
  write(["goal_entries"], (tx) => {
    liveDeposit(tx, id);
    mutations.softDeleteGoalEntry(tx, id);
  });
}
