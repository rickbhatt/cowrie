import { newId } from "@/db/id";
import { cycles as cyclesTable } from "@/db/models/cycles.models";
import * as mutations from "@/db/mutations/cycles.mutations";
import { updateLedger } from "@/db/mutations/ledgers.mutations";
import { softDelete } from "@/db/mutations/soft-delete";
import * as queries from "@/db/queries/cycles.queries";
import { getLedger, listOwnedLedgers } from "@/db/queries/ledgers.queries";
import {
  changeCycleEnd as planEndChange,
  changePeriodEnd as planPeriodEnd,
  cycleRepeat,
  planFirstCycle,
  planMissingCycles,
} from "@/domain/cycles";
import { pauseFromPeriodEnd } from "@/domain/goals";
import type {
  CalendarDate,
  Cycle,
  CycleEndChange,
  CycleRange,
  CycleRepeat,
  CycleRow,
  Executor,
  FirstCycle,
  Ledger,
  Paise,
  PlannedCycle,
} from "@/types";

import { getDatabase, write } from "./database";
import { assertBudget, assertDate, NotFoundError } from "./errors";
import { readActiveLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";
import { readDefaultBudget } from "./settings";

/**
 * The cycles a ledger needs to cover `today`. None with Cycles off: a period never repeats. In
 * someone else's ledger they stand in until the owner's sync, so they get no budget: the
 * default one is this user's own.
 */
function missingCycles(
  db: Executor,
  ledger: Ledger,
  today: CalendarDate,
): PlannedCycle[] {
  if (!ledger.usesCycles) return [];
  return planMissingCycles(
    queries.listCycles(db, ledger.id),
    ledger.cycleStartDay,
    today,
    ledger.ownerId === getSession(db).userId ? readDefaultBudget(db) : null,
  );
}

/** Inserts the cycles a ledger needs to cover `today`. Returns how many were added. */
export function insertMissingCycles(
  tx: Executor,
  ledger: Ledger,
  today: CalendarDate,
): number {
  const planned = missingCycles(tx, ledger, today);
  mutations.insertCycles(
    tx,
    planned.map((cycle) => ({ id: newId(), ledgerId: ledger.id, ...cycle })),
  );
  return planned.length;
}

/** Removes the cycles starting after a date: they exist only if the device clock went back. */
export function removeCyclesAfter(
  tx: Executor,
  ledgerId: string,
  date: CalendarDate,
): void {
  for (const later of queries.listCycles(tx, ledgerId)) {
    if (later.startDate > date) softDelete(tx, cyclesTable, later.id);
  }
}

function currentCycleIn(
  tx: Executor,
  ledger: Ledger,
  today: CalendarDate,
): Cycle {
  insertMissingCycles(tx, ledger, today);
  const cycle = queries.getCycleForDate(tx, ledger.id, today);
  if (!cycle) throw new Error(`No cycle contains ${today}`);
  return cycle;
}

/** The ledgers whose cycles this phone keeps up to date: the active one and every own one. */
function ledgersToCover(db: Executor): Ledger[] {
  const active = readActiveLedger(db);
  const own = listOwnedLedgers(db, getSession(db).userId);
  return [active, ...own.filter((ledger) => ledger.id !== active.id)];
}

/**
 * Creates cycle rows on demand so that today has one: every cycle the app wasn't opened
 * for, in every ledger the user owns (Personal's fill goals whichever ledger is active). New
 * cycles get the default budget. Called when the app opens and whenever the date
 * changes or the app comes back to the foreground. Does nothing before the first cycle is
 * picked (`startFirstCycle`), or with Cycles off. Returns how many cycles were added.
 */
export function ensureCycles(today: CalendarDate): number {
  assertDate(today);
  const db = getDatabase();
  const due = ledgersToCover(db).filter(
    (ledger) => missingCycles(db, ledger, today).length > 0,
  );
  if (due.length === 0) return 0;
  return write(["cycles"], (tx) =>
    due.reduce((n, ledger) => n + insertMissingCycles(tx, ledger, today), 0),
  );
}

/** Whether the ledger has a cycle or a period (an open-ended one counts). */
function hasCycles(db: Executor): boolean {
  return queries.getLatestPeriod(db, getSession(db).ledgerId) !== undefined;
}

/**
 * Creates the first cycle from the range the user picked on first launch (it must contain
 * today) and keeps its day of the month on the ledger when it's a calendar month, so later
 * cycles repeat it. Gets the default budget. Throws a RangeError for a range without today,
 * or an Error once cycles exist (the first cycle is picked once).
 */
export function startFirstCycle(
  range: CycleRange,
  today: CalendarDate,
): FirstCycle {
  assertDate(range.startDate);
  assertDate(range.endDate);
  assertDate(today);
  return write(["cycles", "ledgers"], (tx) => {
    if (hasCycles(tx)) throw new Error("The first cycle already exists");
    const ledger = readActiveLedger(tx);
    const first = planFirstCycle(range, today, ledger.cycleStartDay);
    mutations.insertCycles(tx, [
      {
        id: newId(),
        ledgerId: ledger.id,
        ...first.cycle,
        budgetPaise: readDefaultBudget(tx),
      },
    ]);
    if (first.monthDay !== ledger.cycleStartDay) {
      updateLedger(tx, ledger.id, { cycleStartDay: first.monthDay });
    }
    return first;
  });
}

/** True until the first cycle is picked (a fresh install). */
export function needsFirstCycle(): boolean {
  return !hasCycles(getDatabase());
}

/** `needsFirstCycle`, live: the app shows the first-cycle screen while it's true. */
export function useNeedsFirstCycle(): boolean {
  return useLiveQuery(["cycles", "settings"], (db) => !hasCycles(db), []);
}

/** All cycles, newest first. */
export function listCycles(): Cycle[] {
  const db = getDatabase();
  return queries.listCycles(db, getSession(db).ledgerId);
}

export function getCycle(id: string): Cycle | undefined {
  return queries.getCycle(getDatabase(), id);
}

/** The cycle containing a date, if one exists (dates before the first cycle have none). */
export function getCycleForDate(date: CalendarDate): Cycle | undefined {
  const db = getDatabase();
  return queries.getCycleForDate(db, getSession(db).ledgerId, date);
}

/** Sets one cycle's budget; null removes it. */
export function setCycleBudget(
  cycleId: string,
  budgetPaise: Paise | null,
): void {
  assertBudget(budgetPaise);
  write(["cycles"], (tx) => {
    if (!mutations.updateCycle(tx, cycleId, { budgetPaise })) {
      throw new NotFoundError("Cycle", cycleId);
    }
  });
}

/**
 * Moves the current cycle's end (the only way cycles change; finished cycles never do). The
 * next cycle repeats the new range, or, when the cycle now ends yesterday, starts today with
 * the range from before (see `changeCycleEnd` in the cycle engine); in that case it's
 * created now with the default budget. Cycles after the current one shouldn't exist, but if
 * the device clock went back they're removed. Throws a RangeError for an end before
 * yesterday or before the cycle's start, or an Error with Cycles off (`changePeriodEnd`).
 * Returns what changed.
 */
export function changeCycleEnd(
  newEnd: CalendarDate,
  today: CalendarDate,
): CycleEndChange {
  assertDate(newEnd);
  assertDate(today);
  return write(["cycles", "ledgers"], (tx) => {
    const ledger = readActiveLedger(tx);
    if (!ledger.usesCycles) {
      throw new Error("Cycles are off: change the period's end instead");
    }
    const current = currentCycleIn(tx, ledger, today);
    const change = planEndChange(current, today, newEnd, ledger.cycleStartDay);
    if (newEnd === current.endDate) return change;

    removeCyclesAfter(tx, ledger.id, current.startDate);
    mutations.updateCycle(tx, current.id, { endDate: newEnd });
    if (change.monthDay !== ledger.cycleStartDay) {
      updateLedger(tx, ledger.id, { cycleStartDay: change.monthDay });
    }
    if (change.endedEarly) {
      mutations.insertCycles(tx, [
        {
          id: newId(),
          ledgerId: ledger.id,
          ...change.next,
          budgetPaise: readDefaultBudget(tx),
        },
      ]);
    }
    return change;
  });
}

/** A ledger's period (Cycles off): its latest row. Undefined before it has one. */
export function getPeriod(ledgerId: string): CycleRow | undefined {
  return queries.getLatestPeriod(getDatabase(), ledgerId);
}

/**
 * Moves the end of a ledger's period (Cycles off only), or removes it with null. It can move
 * after it has passed too, which reopens the ledger when it's today or later. Throws a
 * RangeError for an end before the period's start, or an Error with Cycles on.
 */
export function changePeriodEnd(
  ledgerId: string,
  newEnd: CalendarDate | null,
): void {
  write(["cycles", "ledgers"], (tx) => movePeriodEnd(tx, ledgerId, newEnd));
}

/** `changePeriodEnd` inside a transaction. Returns the period's id. */
export function movePeriodEnd(
  tx: Executor,
  ledgerId: string,
  newEnd: CalendarDate | null,
): string {
  if (newEnd !== null) assertDate(newEnd);
  const ledger = getLedger(tx, ledgerId);
  if (!ledger || ledger.deletedAt) throw new NotFoundError("Ledger", ledgerId);
  if (ledger.usesCycles) {
    throw new Error("Cycles are on: change the current cycle's end instead");
  }
  const period = queries.getLatestPeriod(tx, ledgerId);
  if (!period) throw new NotFoundError("Period of ledger", ledgerId);
  const { endDate } = planPeriodEnd(period, newEnd);
  if (endDate === period.endDate) return period.id;
  mutations.updateCycle(tx, period.id, { endDate });
  if (ledger.isPersonal && endDate !== null) {
    updateLedger(tx, ledgerId, {
      goalPauses: pauseFromPeriodEnd(ledger.goalPauses, endDate),
    });
  }
  return period.id;
}

function readCycleRepeat(
  db: Executor,
  today: CalendarDate,
): CycleRepeat | undefined {
  const ledger = readActiveLedger(db);
  if (!ledger.usesCycles) return undefined;
  const current = queries.getCycleForDate(db, ledger.id, today);
  return current ? cycleRepeat(current, ledger.cycleStartDay) : undefined;
}

/**
 * How the cycle after today's one will repeat it ("Repeats monthly / every 45 days").
 * Undefined with Cycles off.
 */
export function getCycleRepeat(today: CalendarDate): CycleRepeat | undefined {
  return readCycleRepeat(getDatabase(), today);
}

/** `getCycleRepeat`, live. Undefined with Cycles off, or for a moment on a new day. */
export function useCycleRepeat(today: CalendarDate): CycleRepeat | undefined {
  return useLiveQuery(
    ["cycles", "ledgers", "settings"],
    (db) => readCycleRepeat(db, today),
    [today],
  );
}

/** All cycles, newest first, live (cycle picker, history). */
export function useCycles(): Cycle[] {
  return useLiveQuery(
    ["cycles", "settings"],
    (db) => queries.listCycles(db, getSession(db).ledgerId),
    [],
  );
}

function readEarliestEntryDate(
  db: Executor,
  ledgerId = getSession(db).ledgerId,
): CalendarDate | undefined {
  return getLedger(db, ledgerId)?.usesCycles
    ? queries.listCycles(db, ledgerId).at(-1)?.startDate
    : queries.getLatestPeriod(db, ledgerId)?.startDate;
}

/**
 * The earliest date an entry shows on in a ledger (the active one by default): the first
 * cycle's start, or with Cycles off the period's. Undefined before there's a cycle.
 */
export function getEarliestEntryDate(
  ledgerId?: string,
): CalendarDate | undefined {
  return readEarliestEntryDate(getDatabase(), ledgerId);
}

/** `getEarliestEntryDate`, live. */
export function useEarliestEntryDate(
  ledgerId?: string,
): CalendarDate | undefined {
  return useLiveQuery(
    ["ledgers", "cycles", "settings"],
    (db) => readEarliestEntryDate(db, ledgerId),
    [ledgerId],
  );
}

export function useCycle(id: string | undefined): Cycle | undefined {
  return useLiveQuery(
    ["cycles"],
    (db) => (id ? queries.getCycle(db, id) : undefined),
    [id],
  );
}

/**
 * The cycle containing `today`, live. Pass `useToday()`. It's undefined only for a moment
 * on a new day, until `ensureCycles` adds the new cycle.
 */
export function useCurrentCycle(today: CalendarDate): Cycle | undefined {
  return useLiveQuery(
    ["cycles", "settings"],
    (db) => queries.getCycleForDate(db, getSession(db).ledgerId, today),
    [today],
  );
}
