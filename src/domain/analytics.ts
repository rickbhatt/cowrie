/**
 * Analytics: pure functions over entries and cycles. Expenses are the main data, income is
 * the baseline. Every metric based on income is `null` when there is no income, so nothing
 * ever divides by zero; the UI shows an "Add income" prompt instead.
 *
 * Callers pass the entries they have (a superset is fine: each function keeps only the
 * entries dated inside the range it works on) and "today". Shares and rates are ratios
 * (0.4 = 40%); `formatPercent` turns them into labels.
 */

import type {
  AnalyticsExpense,
  AnalyticsIncome,
  BudgetStatus,
  BudgetUse,
  CalendarDate,
  CategoryShare,
  CycleAmount,
  CycleProgress,
  CycleRange,
  CycleStatus,
  CycleSummary,
  CycleSummaryInput,
  CycleTrendPoint,
  DailySpending,
  DailySpendingDay,
  HistoryCycle,
  HistorySpending,
  HistoryTotals,
  MoneyDelta,
  Paise,
  PaymentMethod,
  PaymentMethodShare,
  Period,
  Projection,
  SummaryDeltas,
  Totals,
} from "@/types";

import { cycleContains, cycleLength, daysElapsed, daysLeft } from "./cycles";
import { addDays } from "./dates";
import { PAYMENT_METHODS } from "./entries";

type Dated = { date: CalendarDate };
type Amount = { amountPaise: Paise };

/** Projection starts on this day of the cycle (day 1 is the start date). */
export const PROJECTION_FROM_DAY = 4;

export function cycleStatus(cycle: Period, today: CalendarDate): CycleStatus {
  if (today < cycle.startDate) return "upcoming";
  if (cycle.endDate !== null && today > cycle.endDate) return "finished";
  return "running";
}

/** A period's range, or null when it has no end date. */
function closedRange({ startDate, endDate }: Period): CycleRange | null {
  return endDate === null ? null : { startDate, endDate };
}

export function entriesInRange<T extends Dated>(
  entries: readonly T[],
  range: Period,
): T[] {
  return entries.filter((entry) => cycleContains(range, entry.date));
}

/** Total of the entries dated inside `range`. */
export function sumInRange(
  entries: readonly (Dated & Amount)[],
  range: Period,
): Paise {
  let total = 0;
  for (const entry of entries) {
    if (cycleContains(range, entry.date)) total += entry.amountPaise;
  }
  return total;
}

/** `part ÷ whole`, or null when `whole` is zero (or less). */
function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

export function totalsForRange(
  range: Period,
  expenses: readonly (Dated & Amount)[],
  incomes: readonly (Dated & Amount)[],
): Totals {
  const incomePaise = sumInRange(incomes, range);
  const spentPaise = sumInRange(expenses, range);
  const hasIncome = incomePaise > 0;
  return {
    incomePaise,
    spentPaise,
    leftPaise: hasIncome ? incomePaise - spentPaise : null,
    spentOfIncome: ratio(spentPaise, incomePaise),
    savingsRate: hasIncome ? (incomePaise - spentPaise) / incomePaise : null,
  };
}

export function moneyDelta(current: Paise, previous: Paise): MoneyDelta {
  return {
    changePaise: current - previous,
    ratio: previous > 0 ? (current - previous) / previous : null,
  };
}

export function summaryDeltas(
  current: Totals,
  previous: Totals,
): SummaryDeltas {
  return {
    income: moneyDelta(current.incomePaise, previous.incomePaise),
    spent: moneyDelta(current.spentPaise, previous.spentPaise),
    left:
      current.leftPaise !== null && previous.leftPaise !== null
        ? leftDelta(current.leftPaise, previous.leftPaise)
        : null,
    savingsRate:
      current.savingsRate !== null && previous.savingsRate !== null
        ? current.savingsRate - previous.savingsRate
        : null,
  };
}

/** What's left can be negative, so the ratio is taken against its size. */
function leftDelta(current: Paise, previous: Paise): MoneyDelta {
  return {
    changePaise: current - previous,
    ratio: previous !== 0 ? (current - previous) / Math.abs(previous) : null,
  };
}

/**
 * Everything the summary cards show for a cycle. "Left so far" while running, "Saved"
 * once finished: both are `leftPaise`. The deltas compare with the previous cycle's
 * totals, whether this cycle is running or finished.
 */
export function cycleSummary({
  cycle,
  previous,
  today,
  expenses,
  incomes,
}: CycleSummaryInput): CycleSummary {
  const totals = totalsForRange(cycle, expenses, incomes);
  const range = closedRange(cycle);
  const status = cycleStatus(cycle, today);
  const deltas = previous
    ? summaryDeltas(totals, totalsForRange(previous, expenses, incomes))
    : null;
  return {
    ...totals,
    status,
    daysInCycle: range && cycleLength(range),
    daysElapsed: daysElapsed(cycle, today),
    daysLeft: range && daysLeft(range, today),
    deltas,
    projection: projectSpending(cycle, today, totals.spentPaise),
  };
}

/**
 * Projection = (spent so far ÷ days elapsed) × days in cycle, rounded to the paisa.
 * Current cycle only, from day 4. A period with no end date has none.
 */
export function projectSpending(
  cycle: Period,
  today: CalendarDate,
  spentPaise: Paise,
): Projection {
  const { startDate, endDate } = cycle;
  if (endDate === null) return { kind: "open-ended" };
  const status = cycleStatus(cycle, today);
  if (status === "finished") return { kind: "finished" };
  const elapsed = daysElapsed(cycle, today);
  if (status === "upcoming" || elapsed < PROJECTION_FROM_DAY) {
    return { kind: "not-enough-data" };
  }
  return {
    kind: "ready",
    projectedPaise: Math.round(
      (spentPaise * cycleLength({ startDate, endDate })) / elapsed,
    ),
  };
}

/**
 * Where spending stands against the cycle's budget (the Home budget row). The budget only
 * warns: green on track, amber heading over, red over.
 */
export function budgetStatus(
  budgetPaise: Paise | null,
  spentPaise: Paise,
  projection: Projection,
): BudgetStatus {
  if (budgetPaise === null) return { kind: "none" };
  if (spentPaise > budgetPaise) {
    return { kind: "over", overPaise: spentPaise - budgetPaise };
  }
  switch (projection.kind) {
    case "finished":
    case "open-ended":
      return { kind: "under", underPaise: budgetPaise - spentPaise };
    case "not-enough-data":
      return { kind: "not-enough-data" };
    case "ready":
      return projection.projectedPaise > budgetPaise
        ? { kind: "heading-over", projectedPaise: projection.projectedPaise }
        : { kind: "on-track", projectedPaise: projection.projectedPaise };
  }
}

/** How much of the budget is used and what's left of it (ledgers with Income off). */
export function budgetUse(
  budgetPaise: Paise | null,
  spentPaise: Paise,
): BudgetUse {
  if (budgetPaise === null) return { leftPaise: null, spentOfBudget: null };
  return {
    leftPaise: budgetPaise - spentPaise,
    spentOfBudget: ratio(spentPaise, budgetPaise),
  };
}

/**
 * The time marker on the Home summary bar and the header's "N days left". Null for a period
 * with no end date.
 */
export function cycleProgress(
  cycle: CycleRange,
  today: CalendarDate,
): CycleProgress;
export function cycleProgress(
  cycle: Period,
  today: CalendarDate,
): CycleProgress | null;
export function cycleProgress(
  period: Period,
  today: CalendarDate,
): CycleProgress | null {
  const cycle = closedRange(period);
  if (!cycle) return null;
  const length = cycleLength(cycle);
  const status = cycleStatus(cycle, today);
  if (status === "finished") return { daysLeftWithToday: 0, elapsedShare: 1 };
  if (status === "upcoming") {
    return { daysLeftWithToday: length, elapsedShare: 0 };
  }
  return {
    daysLeftWithToday: daysLeft(cycle, today) + 1,
    elapsedShare: (daysElapsed(cycle, today) - 1) / length,
  };
}

/**
 * The amount the "Income received?" prompt suggests: the largest income in the previous
 * cycle, or null if it had none.
 */
export function suggestedIncome(
  incomes: readonly AnalyticsIncome[],
  previous: CycleRange,
): Paise | null {
  let largest: Paise | null = null;
  for (const income of entriesInRange(incomes, previous)) {
    if (largest === null || income.amountPaise > largest) {
      largest = income.amountPaise;
    }
  }
  return largest;
}

/**
 * Spending per category in a range, largest first, for the donut and its legend. Only
 * categories with spending appear. Pass the range's income for "% of income".
 */
export function categoryBreakdown(
  expenses: readonly AnalyticsExpense[],
  range: Period,
  incomePaise: Paise,
): CategoryShare[] {
  const byCategory = new Map<string, { amountPaise: Paise; count: number }>();
  let total = 0;
  for (const expense of entriesInRange(expenses, range)) {
    const row = byCategory.get(expense.categoryId) ?? {
      amountPaise: 0,
      count: 0,
    };
    row.amountPaise += expense.amountPaise;
    row.count += 1;
    byCategory.set(expense.categoryId, row);
    total += expense.amountPaise;
  }
  return [...byCategory]
    .map(([categoryId, { amountPaise, count }]) => ({
      categoryId,
      amountPaise,
      count,
      shareOfSpending: amountPaise / total,
      shareOfIncome: ratio(amountPaise, incomePaise),
    }))
    .sort(
      (a, b) =>
        b.amountPaise - a.amountPaise ||
        b.count - a.count ||
        a.categoryId.localeCompare(b.categoryId),
    );
}

/**
 * One category's spending in each of the given cycles, oldest first (category drill-down
 * bars). Pass the last six cycles.
 */
export function categoryTrend<C extends CycleRange>(
  cycles: readonly C[],
  categoryId: string,
  expenses: readonly AnalyticsExpense[],
): CycleAmount<C>[] {
  const inCategory = expenses.filter((e) => e.categoryId === categoryId);
  return sortOldestFirst(cycles).map((cycle) => ({
    cycle,
    amountPaise: sumInRange(inCategory, cycle),
  }));
}

/**
 * Category ids by how often they were used, most first; ties go to the one used most
 * recently. Pass a recent window of expenses (the add sheet puts these first).
 */
export function mostUsedCategories(
  expenses: readonly AnalyticsExpense[],
  limit?: number,
): string[] {
  const usage = new Map<string, { count: number; lastDate: CalendarDate }>();
  for (const expense of expenses) {
    const row = usage.get(expense.categoryId);
    if (!row) {
      usage.set(expense.categoryId, { count: 1, lastDate: expense.date });
    } else {
      row.count += 1;
      if (expense.date > row.lastDate) row.lastDate = expense.date;
    }
  }
  const ids = [...usage]
    .sort(
      ([idA, a], [idB, b]) =>
        b.count - a.count ||
        (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : 0) ||
        idA.localeCompare(idB),
    )
    .map(([id]) => id);
  return limit === undefined ? ids : ids.slice(0, limit);
}

/** The most days the daily chart fits; a longer period shows its latest `LATEST_DAYS`. */
export const MAX_CHART_DAYS = 62;
export const LATEST_DAYS = 30;

/**
 * One entry per day of the cycle, for the daily bars and the "avg ₹800 a day" line. A period
 * with no end date runs up to today. One too long to chart gives only its latest days (up to
 * today); the average still covers all of it.
 */
export function dailySpending(
  cycle: Period,
  today: CalendarDate,
  expenses: readonly AnalyticsExpense[],
): DailySpending {
  const byDate = new Map<CalendarDate, Paise>();
  let spent = 0;
  for (const expense of entriesInRange(expenses, cycle)) {
    byDate.set(
      expense.date,
      (byDate.get(expense.date) ?? 0) + expense.amountPaise,
    );
    spent += expense.amountPaise;
  }
  const { startDate } = cycle;
  const latest = today < startDate ? startDate : today;
  const length = cycleLength({ startDate, endDate: cycle.endDate ?? latest });
  const elapsed = daysElapsed(cycle, today);
  const tooLong = length > MAX_CHART_DAYS;
  const end = tooLong ? Math.max(elapsed, LATEST_DAYS) : length;
  const days: DailySpendingDay[] = [];
  for (let i = tooLong ? end - LATEST_DAYS : 0; i < end; i++) {
    const date = addDays(startDate, i);
    days.push({
      date,
      day: i + 1,
      amountPaise: byDate.get(date) ?? 0,
      isToday: date === today,
      isFuture: date > today,
    });
  }
  return {
    days,
    averagePaise: elapsed > 0 ? Math.round(spent / elapsed) : null,
    lastDays: tooLong ? LATEST_DAYS : null,
  };
}

/**
 * Income and spending for the last `count` cycles that have started, oldest first
 * ("Last 6 cycles": spent vs income, with the running cycle's projection dashed).
 */
export function cycleTrend<C extends CycleRange>(
  cycles: readonly C[],
  today: CalendarDate,
  expenses: readonly AnalyticsExpense[],
  incomes: readonly AnalyticsIncome[],
  count = 6,
): CycleTrendPoint<C>[] {
  const started = sortOldestFirst(cycles).filter((c) => c.startDate <= today);
  return started.slice(Math.max(0, started.length - count)).map((cycle) => {
    const spentPaise = sumInRange(expenses, cycle);
    const projection = projectSpending(cycle, today, spentPaise);
    return {
      cycle,
      status: cycleStatus(cycle, today),
      incomePaise: sumInRange(incomes, cycle),
      spentPaise,
      projectedPaise:
        projection.kind === "ready" ? projection.projectedPaise : null,
    };
  });
}

/**
 * Cycle history's header: "Avg savings rate" and "Saved, N cycles". Only finished cycles
 * with income count; the running cycle's figures aren't final.
 *
 * The rate is weighted (total saved ÷ total income), not a mean of each cycle's rate, so a
 * cycle with little income can't swing it (₹2,000 in, ₹10,000 out is −400% on its own)
 * and it always agrees with the "Saved" total beside it.
 */
export function historyTotals(cycles: readonly HistoryCycle[]): HistoryTotals {
  let cycleCount = 0;
  let savedPaise = 0;
  let incomePaise = 0;
  for (const cycle of cycles) {
    if (cycle.status !== "finished" || cycle.incomePaise <= 0) continue;
    cycleCount += 1;
    savedPaise += cycle.incomePaise - cycle.spentPaise;
    incomePaise += cycle.incomePaise;
  }
  return {
    cycleCount,
    savedPaise,
    incomePaise,
    savingsRate: ratio(savedPaise, incomePaise),
  };
}

/** Cycle history's header with Income off: what the finished cycles spent, and the average. */
export function historySpending(
  cycles: readonly HistoryCycle[],
): HistorySpending {
  const finished = cycles.filter((cycle) => cycle.status === "finished");
  const spentPaise = finished.reduce((sum, c) => sum + c.spentPaise, 0);
  return {
    cycleCount: finished.length,
    spentPaise,
    averagePaise:
      finished.length > 0 ? Math.round(spentPaise / finished.length) : null,
  };
}

function sortOldestFirst<C extends CycleRange>(cycles: readonly C[]): C[] {
  return [...cycles].sort((a, b) =>
    a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0,
  );
}

/** Spending per payment method in a range, largest first. Methods not used are left out. */
export function paymentMethodSplit(
  expenses: readonly AnalyticsExpense[],
  range: Period,
): PaymentMethodShare[] {
  const totals = new Map<PaymentMethod, Paise>();
  let total = 0;
  for (const expense of entriesInRange(expenses, range)) {
    totals.set(
      expense.paymentMethod,
      (totals.get(expense.paymentMethod) ?? 0) + expense.amountPaise,
    );
    total += expense.amountPaise;
  }
  return PAYMENT_METHODS.filter((method) => totals.has(method))
    .map((method) => {
      const amountPaise = totals.get(method) ?? 0;
      return { method, amountPaise, share: amountPaise / total };
    })
    .sort((a, b) => b.amountPaise - a.amountPaise); // stable: ties keep UPI, Cash, Card, Bank
}

/** The largest expenses in a range, largest first; ties go to the newer one. */
export function topExpenses<T extends AnalyticsExpense>(
  expenses: readonly T[],
  range: Period,
  limit = 5,
): T[] {
  return entriesInRange(expenses, range)
    .sort(
      (a, b) =>
        b.amountPaise - a.amountPaise ||
        (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

// ─── Formatting ─────────────────────────────────────────────────────────────

/**
 * A ratio as a whole percentage: 0.4 → "40%". Small non-zero shares show as "<1%" so a
 * category never reads as 0%. Negative ratios (overspent) keep their sign: "-12%".
 */
export function formatPercent(value: number): string {
  if (value > 0 && value < 0.005) return "<1%";
  const rounded = Math.round(Math.abs(value) * 100);
  return (value < 0 && rounded !== 0 ? "-" : "") + rounded + "%";
}

/**
 * Spending as a share of income, like `formatPercent` but never rounded onto 100% unless
 * spending equals income: 1.004 → "101%" (overspent), 0.996 → "99%" (still under).
 */
export function formatSpentOfIncome(value: number): string {
  const rounded = Math.round(value * 100);
  if (value > 1 && rounded <= 100) return "101%";
  if (value < 1 && rounded >= 100) return "99%";
  return formatPercent(value);
}

/** A change in a rate as whole percentage points, unsigned: 0.01 → "1 pt", 0.03 → "3 pts". */
export function formatPoints(change: number): string {
  const points = Math.round(Math.abs(change) * 100);
  return `${points} ${points === 1 ? "pt" : "pts"}`;
}
