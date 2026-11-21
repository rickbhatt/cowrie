import type { Cycle } from "@/db/models/cycles.models";
import * as cycleQueries from "@/db/queries/cycles.queries";
import * as expenseQueries from "@/db/queries/expenses.queries";
import * as incomeQueries from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import {
  categoryBreakdown,
  cycleProgress,
  cycleSummary,
  cycleTrend,
  dailySpending,
  paymentMethodSplit,
  topExpenses,
  type CycleProgress,
  type CycleSummary,
  type CycleTrendPoint,
  type DailySpending,
  type PaymentMethodShare,
} from "@/domain/analytics";
import { addDays, type CalendarDate } from "@/domain/dates";

import type { CategorySpending } from "./cycle-overview";
import { resolveCycle } from "./cycle-overview";
import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

type ExpenseWithCategory = expenseQueries.ExpenseWithCategory;

/** How many cycles the trend chart shows, ending with the cycle on screen. */
export const TREND_CYCLES = 6;

/** Everything the Insights screen shows for one cycle. */
export type CycleInsights = {
  cycle: Cycle;
  /** The cycle right before it, if any (what the deltas compare with). */
  previous: Cycle | null;
  summary: CycleSummary;
  progress: CycleProgress;
  /** Spending per category, largest first. */
  categories: CategorySpending[];
  daily: DailySpending;
  /** Up to six cycles ending with this one, oldest first. */
  trend: CycleTrendPoint<Cycle>[];
  /** Spending per payment method, largest first. */
  payments: PaymentMethodShare[];
  /** The five largest expenses, largest first. */
  topExpenses: ExpenseWithCategory[];
  /** Number of expenses in the cycle. */
  expenseCount: number;
};

function readInsights(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleInsights | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, ledgerId, cycleId, today);
  if (!cycle) return undefined;

  const previous =
    cycleQueries.getCycleEndingOn(db, ledgerId, addDays(cycle.startDate, -1)) ??
    null;
  // The trend ends with the cycle on screen, so a finished cycle shows its own history.
  const trendCycles = cycleQueries
    .listCycles(db, ledgerId)
    .filter((c) => c.startDate <= cycle.startDate)
    .slice(0, TREND_CYCLES);
  const from = trendCycles.at(-1)?.startDate ?? cycle.startDate;
  const range = { from, to: cycle.endDate };
  const allExpenses = expenseQueries.listExpenses(db, ledgerId, range);
  const incomes = incomeQueries.listIncomes(db, ledgerId, range);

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
    previous,
    summary,
    progress: cycleProgress(cycle, today),
    categories: categoryBreakdown(expenses, cycle, summary.incomePaise).map(
      (share) => ({
        ...share,
        // Every share comes from an expense, so its category is in the map.
        category: categoryById.get(share.categoryId)!,
      }),
    ),
    daily: dailySpending(cycle, today, expenses),
    trend: cycleTrend(trendCycles, today, allExpenses, incomes, TREND_CYCLES),
    payments: paymentMethodSplit(expenses, cycle),
    topExpenses: topExpenses(expenses, cycle),
    expenseCount: expenses.length,
  };
}

/**
 * One cycle's insights: summary with deltas, category split, daily spending, the six-cycle
 * trend, payment methods and top expenses. Pass a cycle id (the cycle picked in the cycle
 * picker), or nothing for the current cycle; an id that no longer exists also falls back to
 * the current cycle.
 */
export function getCycleInsights(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleInsights | undefined {
  return readInsights(getDatabase(), cycleId, today);
}

/** `getCycleInsights`, live. */
export function useCycleInsights(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleInsights | undefined {
  return useLiveQuery(
    ["cycles", "expenses", "incomes", "categories", "settings"],
    (db) => readInsights(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
