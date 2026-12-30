import { cycleCloseToldKey } from "@/db/models/settings.models";
import { setSetting } from "@/db/mutations/settings.mutations";
import * as cycleQueries from "@/db/queries/cycles.queries";
import { sumExpenses } from "@/db/queries/expenses.queries";
import { listGoals } from "@/db/queries/goals.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { toCalendarDate } from "@/domain/dates";
import { cycleCloseSummary, finishedInPause } from "@/domain/goals";
import type {
  CalendarDate,
  ClosedCycleGoal,
  Cycle,
  CycleCloseSummary,
  Executor,
} from "@/types";

import { getDatabase, write } from "./database";
import { assertDate } from "./errors";
import { useLiveQuery } from "./live-query";
import { readPersonalLedger } from "./ledgers";
import { getSession } from "./session";
import { readCycleCloseNotice } from "./settings";

/*
 * The "Cycle closed" goals notification: when a Personal ledger cycle finishes (its end
 * passes at midnight, or it's ended early), tell what it saved toward the active goals. Only
 * the Personal ledger fills goals, so other ledgers' cycles are never told about. Only the latest finished
 * cycle is told about, once: a per-ledger setting keeps the end date of the last one handled,
 * and moves on even when there's nothing to tell, the notification is off, or the cycle
 * finished while goals weren't being filled (Cycles or Income off).
 */

/** The newest cycle that has finished by `today`, if any. */
function latestFinished(
  db: Executor,
  ledgerId: string,
  today: CalendarDate,
): Cycle | undefined {
  // Newest first.
  return cycleQueries
    .listCycles(db, ledgerId)
    .find((cycle) => cycle.endDate < today);
}

/**
 * Something to handle: the latest finished cycle's end date ("" with none) when it hasn't
 * been handled yet, or before the first check; null when there's nothing new.
 */
function readPendingClose(
  db: Executor,
  today: CalendarDate,
): CalendarDate | null {
  const ledgerId = readPersonalLedger(db).id;
  const told = getSetting(db, cycleCloseToldKey(ledgerId));
  const end = latestFinished(db, ledgerId, today)?.endDate ?? "";
  if (told === undefined) return end;
  return end > told ? end : null;
}

/** `readPendingClose`, live: the keeper acts whenever it isn't null. */
export function usePendingCycleClose(today: CalendarDate): CalendarDate | null {
  return useLiveQuery(
    ["cycles", "settings"],
    (db) => readPendingClose(db, today),
    [today],
  );
}

/**
 * Marks the latest finished cycle as handled and returns what to tell about it, or null:
 * nothing new, the first check (cycles that finished before it are old news), the
 * notification turned off, a cycle that finished while goals weren't being filled, or nothing
 * to tell (no income, nothing saved, no active goal it counts toward).
 */
export function takeCycleClose(
  today: CalendarDate,
): CycleCloseSummary<ClosedCycleGoal> | null {
  assertDate(today);
  if (readPendingClose(getDatabase(), today) === null) return null;
  return write(["settings"], (tx) => {
    const { userId } = getSession(tx);
    const personal = readPersonalLedger(tx);
    const ledgerId = personal.id;
    const key = cycleCloseToldKey(ledgerId);
    const told = getSetting(tx, key);
    const cycle = latestFinished(tx, ledgerId, today);
    const end = cycle?.endDate ?? "";
    if (told !== undefined && end <= told) return null;
    setSetting(tx, key, end);
    if (told === undefined || !cycle || !readCycleCloseNotice(tx)) return null;
    if (finishedInPause(cycle, personal.goalPauses)) return null;

    const range = { from: cycle.startDate, to: cycle.endDate };
    const goals = listGoals(tx, userId).map((goal) => ({
      id: goal.id,
      name: goal.name,
      countsFrom: goal.countsFrom,
      achievedOn: goal.achievedAt ? toCalendarDate(goal.achievedAt) : null,
    }));
    return cycleCloseSummary(
      {
        ...cycle,
        incomePaise: sumIncomes(tx, ledgerId, range),
        spentPaise: sumExpenses(tx, ledgerId, range),
      },
      goals,
    );
  });
}
