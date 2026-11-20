import type { Cycle } from "@/db/models/cycles.models";
import * as expenseQueries from "@/db/queries/expenses.queries";
import type { Executor } from "@/db/types";
import type { CalendarDate } from "@/domain/dates";

import { resolveCycle } from "./cycle-overview";
import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/** A cycle and its expenses (with their category), newest first. */
export type CycleExpenses = {
  cycle: Cycle;
  expenses: expenseQueries.ExpenseWithCategory[];
};

function readCycleExpenses(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleExpenses | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, ledgerId, cycleId, today);
  if (!cycle) return undefined;
  const expenses = expenseQueries.listExpenses(db, ledgerId, {
    from: cycle.startDate,
    to: cycle.endDate,
  });
  return { cycle, expenses };
}

/**
 * One cycle's expenses, for the Expenses list. Pass a cycle id (the cycle picked in the
 * cycle picker), or nothing for the current cycle; an id that no longer exists also falls
 * back to the current cycle.
 */
export function getCycleExpenses(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleExpenses | undefined {
  return readCycleExpenses(getDatabase(), cycleId, today);
}

/** `getCycleExpenses`, live. */
export function useCycleExpenses(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleExpenses | undefined {
  return useLiveQuery(
    ["cycles", "expenses", "categories", "settings"],
    (db) => readCycleExpenses(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
