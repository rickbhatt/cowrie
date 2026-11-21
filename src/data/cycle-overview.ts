import type { Cycle } from "@/db/models/cycles.models";
import * as cycleQueries from "@/db/queries/cycles.queries";
import * as expenseQueries from "@/db/queries/expenses.queries";
import * as incomeQueries from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import {
  budgetStatus,
  categoryBreakdown,
  cycleProgress,
  cycleSummary,
  suggestedIncome,
  type BudgetStatus,
  type CategoryShare,
  type CycleProgress,
  type CycleSummary,
} from "@/domain/analytics";
import { addDays, type CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

type ExpenseWithCategory = expenseQueries.ExpenseWithCategory;

export type CategorySpending = CategoryShare & {
  category: ExpenseWithCategory["category"];
};

/** Everything Home shows for one cycle. */
export type CycleOverview = {
  cycle: Cycle;
  summary: CycleSummary;
  progress: CycleProgress;
  budget: BudgetStatus;
  /** Spending per category, largest first. */
  categories: CategorySpending[];
  /** The cycle's expenses, newest first. */
  expenses: ExpenseWithCategory[];
  /** The previous cycle's largest income, for the "Income received?" prompt. */
  suggestedIncomePaise: Paise | null;
};

/** A live cycle by id, or the one containing today when there's no id (or it's gone). */
export function resolveCycle(
  db: Executor,
  ledgerId: string,
  cycleId: string | null | undefined,
  today: CalendarDate,
): Cycle | undefined {
  const chosen = cycleId ? cycleQueries.getCycle(db, cycleId) : undefined;
  if (chosen && !chosen.deletedAt && chosen.ledgerId === ledgerId) {
    return chosen;
  }
  return cycleQueries.getCycleForDate(db, ledgerId, today);
}

function readOverview(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleOverview | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, ledgerId, cycleId, today);
  if (!cycle) return undefined;

  const previous = cycleQueries.getCycleEndingOn(
    db,
    ledgerId,
    addDays(cycle.startDate, -1),
  );
  // From the previous cycle's start, so the deltas and the income suggestion have it too.
  const from = previous?.startDate ?? cycle.startDate;
  const allExpenses = expenseQueries.listExpenses(db, ledgerId, {
    from,
    to: cycle.endDate,
  });
  const incomes = incomeQueries.listIncomes(db, ledgerId, {
    from,
    to: cycle.endDate,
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
    ["cycles", "expenses", "incomes", "categories", "settings"],
    (db) => readOverview(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
