import * as cycleQueries from "@/db/queries/cycles.queries";
import * as expenseQueries from "@/db/queries/expenses.queries";
import * as incomeQueries from "@/db/queries/incomes.queries";
import {
  budgetStatus,
  categoryBreakdown,
  cycleProgress,
  cycleSummary,
  suggestedIncome,
} from "@/domain/analytics";
import { addDays } from "@/domain/dates";
import type {
  CalendarDate,
  Cycle,
  CycleOverview,
  CycleRow,
  Executor,
} from "@/types";

import { getDatabase } from "./database";
import { readActiveLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/**
 * The active ledger's live cycle by id, or the one containing today when there's no id (or
 * it's gone). With Cycles off it's always the ledger's period, also before it starts and
 * after it ends; its end date can be null.
 */
export function resolveCycle(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleRow | undefined {
  const { id: ledgerId, usesCycles } = readActiveLedger(db);
  if (!usesCycles) return cycleQueries.getLatestPeriod(db, ledgerId);
  const chosen = cycleId ? cycleQueries.getCycle(db, cycleId) : undefined;
  if (chosen && !chosen.deletedAt && chosen.ledgerId === ledgerId) {
    return chosen;
  }
  return cycleQueries.getCycleForDate(db, ledgerId, today);
}

/** The active ledger's cycle right before `cycle`, if any. Always null with Cycles off. */
export function previousCycle(
  db: Executor,
  cycle: Pick<CycleRow, "startDate">,
): Cycle | null {
  const { id: ledgerId, usesCycles } = readActiveLedger(db);
  if (!usesCycles) return null;
  const dayBefore = addDays(cycle.startDate, -1);
  return cycleQueries.getCycleEndingOn(db, ledgerId, dayBefore) ?? null;
}

/**
 * Up to `count` cycles of the active ledger ending with `cycle`, newest first, so a finished
 * cycle shows its own history. Empty with Cycles off.
 */
export function cyclesUpTo(
  db: Executor,
  cycle: Pick<CycleRow, "startDate">,
  count: number,
): Cycle[] {
  const { id: ledgerId, usesCycles } = readActiveLedger(db);
  if (!usesCycles) return [];
  return cycleQueries
    .listCycles(db, ledgerId)
    .filter((c) => c.startDate <= cycle.startDate)
    .slice(0, count);
}

function readOverview(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleOverview | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, cycleId, today);
  if (!cycle) return undefined;

  const previous = previousCycle(db, cycle);
  // From the previous cycle's start, so the deltas and the income suggestion have it too.
  const from = previous?.startDate ?? cycle.startDate;
  const allExpenses = expenseQueries.listExpenses(db, ledgerId, {
    from,
    to: cycle.endDate ?? undefined,
  });
  const incomes = incomeQueries.listIncomes(db, ledgerId, {
    from,
    to: cycle.endDate ?? undefined,
  });

  const summary = cycleSummary({
    cycle,
    previous,
    today,
    expenses: allExpenses,
    incomes,
  });
  const expenses = allExpenses.filter((e) => e.date >= cycle.startDate);
  const categoryById = new Map(expenses.map((e) => [e.categoryId, e.category]));

  return {
    cycle,
    summary,
    progress: cycleProgress(cycle, today),
    budget: budgetStatus(
      cycle.budgetPaise,
      summary.spentPaise,
      summary.projection,
    ),
    categories: categoryBreakdown(expenses, cycle, summary.incomePaise).map(
      (share) => ({
        ...share,
        // Every share comes from an expense, so its category is in the map.
        category: categoryById.get(share.categoryId)!,
      }),
    ),
    expenses,
    suggestedIncomePaise: previous ? suggestedIncome(incomes, previous) : null,
  };
}

/**
 * One cycle's summary, budget status, category split and expenses. Pass a cycle id (the
 * cycle picked in the cycle picker), or nothing for the current cycle; an id that no
 * longer exists also falls back to the current cycle.
 */
export function getCycleOverview(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleOverview | undefined {
  return readOverview(getDatabase(), cycleId, today);
}

/** `getCycleOverview`, live. */
export function useCycleOverview(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleOverview | undefined {
  return useLiveQuery(
    ["ledgers", "cycles", "expenses", "incomes", "categories", "settings"],
    (db) => readOverview(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
