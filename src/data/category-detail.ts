import type { Category } from "@/db/models/categories.models";
import type { Cycle } from "@/db/models/cycles.models";
import * as categoryQueries from "@/db/queries/categories.queries";
import * as cycleQueries from "@/db/queries/cycles.queries";
import * as expenseQueries from "@/db/queries/expenses.queries";
import * as incomeQueries from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import {
  categoryTrend,
  comparisonRange,
  cycleStatus,
  moneyDelta,
  sumInRange,
  type CycleAmount,
  type CycleStatus,
  type MoneyDelta,
} from "@/domain/analytics";
import { addDays, type CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { TREND_CYCLES } from "./cycle-insights";
import { resolveCycle } from "./cycle-overview";
import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/** Everything the category drill-down shows for one category in one cycle. */
export type CategoryDetail = {
  category: Category;
  cycle: Cycle;
  /** The cycle right before it, if any (what the delta compares with). */
  previous: Cycle | null;
  status: CycleStatus;
  /** Spent in the category this cycle. */
  amountPaise: Paise;
  /** Share of the cycle's spending; null when the cycle has no spending. */
  shareOfSpending: number | null;
  /** Share of the cycle's income; null when the cycle has no income. */
  shareOfIncome: number | null;
  /**
   * Change against the previous cycle (a running cycle on day N against the same N days of
   * the previous one); null when there's no previous cycle.
   */
  delta: MoneyDelta | null;
  /** Up to six cycles ending with this one, oldest first. */
  trend: CycleAmount<Cycle>[];
  /** This cycle's expenses in the category, newest first. */
  expenses: expenseQueries.ExpenseWithCategory[];
};

/**
 * `undefined` while there's no cycle for today (a moment on a new day); `null` when the
 * category doesn't exist in this ledger.
 */
function readCategoryDetail(
  db: Executor,
  categoryId: string,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CategoryDetail | null | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, ledgerId, cycleId, today);
  if (!cycle) return undefined;
  // A soft-deleted category still opens: its past expenses keep its name.
  const category = categoryQueries.getCategory(db, categoryId);
  if (!category || category.ledgerId !== ledgerId) return null;

  const previous =
    cycleQueries.getCycleEndingOn(db, ledgerId, addDays(cycle.startDate, -1)) ??
    null;
  const trendCycles = cycleQueries
    .listCycles(db, ledgerId)
    .filter((c) => c.startDate <= cycle.startDate)
    .slice(0, TREND_CYCLES);
  const from = trendCycles.at(-1)?.startDate ?? cycle.startDate;

  const inCategory = expenseQueries.listExpenses(db, ledgerId, {
    from,
    to: cycle.endDate,
    categoryId,
  });
  const range = { from: cycle.startDate, to: cycle.endDate };
  const spentPaise = expenseQueries.sumExpenses(db, ledgerId, range);
  const incomePaise = incomeQueries.sumIncomes(db, ledgerId, range);
  const expenses = inCategory.filter((e) => e.date >= cycle.startDate);
  const amountPaise = sumInRange(expenses, cycle);

  return {
    category,
    cycle,
    previous,
    status: cycleStatus(cycle, today),
    amountPaise,
    shareOfSpending: spentPaise > 0 ? amountPaise / spentPaise : null,
    shareOfIncome: incomePaise > 0 ? amountPaise / incomePaise : null,
    delta: previous
      ? moneyDelta(
          amountPaise,
          sumInRange(inCategory, comparisonRange(previous, cycle, today)),
        )
      : null,
    trend: categoryTrend(trendCycles, categoryId, inCategory),
    expenses,
  };
}

/**
 * One category in one cycle, for the category drill-down. Pass a cycle id (the cycle picked
 * in the cycle picker), or nothing for the current cycle; an id that no longer exists also
 * falls back to the current cycle. Null when the category doesn't exist.
 */
export function getCategoryDetail(
  categoryId: string,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CategoryDetail | null | undefined {
  return readCategoryDetail(getDatabase(), categoryId, cycleId, today);
}

/** `getCategoryDetail`, live. */
export function useCategoryDetail(
  categoryId: string,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CategoryDetail | null | undefined {
  return useLiveQuery(
    ["cycles", "expenses", "incomes", "categories", "settings"],
    (db) => readCategoryDetail(db, categoryId, cycleId, today),
    [categoryId, cycleId ?? null, today],
  );
}
