/**
 * Analytics: pure functions over entries and cycles. Expenses are the main data, income is
 * the baseline. Every metric based on income is `null` when there is no income, so nothing
 * ever divides by zero; the UI shows an "Add income" prompt instead.
 *
 * Callers pass the entries they have (a superset is fine: each function keeps only the
 * entries dated inside the range it works on) and "today". Shares and rates are ratios
 * (0.4 = 40%); `formatPercent` turns them into labels.
 */

import {
  cycleContains,
  cycleLength,
  daysElapsed,
  daysLeft,
  type CycleRange,
} from "./cycles";
import { addDays, type CalendarDate } from "./dates";
import { PAYMENT_METHODS, type PaymentMethod } from "./entries";
import type { Paise } from "./money";

/** The fields analytics needs from an expense. Rows with more fields pass straight in. */
export type AnalyticsExpense = {
  id: string;
  amountPaise: Paise;
  date: CalendarDate;
  categoryId: string;
  paymentMethod: PaymentMethod;
};

/** The fields analytics needs from an income entry. */
export type AnalyticsIncome = { amountPaise: Paise; date: CalendarDate };

type Dated = { date: CalendarDate };
type Amount = { amountPaise: Paise };

/** Projection starts on this day of the cycle (day 1 is the start date). */
export const PROJECTION_FROM_DAY = 4;

export type CycleStatus = "upcoming" | "running" | "finished";

export function cycleStatus(
  cycle: CycleRange,
  today: CalendarDate,
): CycleStatus {
  if (today < cycle.startDate) return "upcoming";
  if (today > cycle.endDate) return "finished";
  return "running";
}

export function entriesInRange<T extends Dated>(
  entries: readonly T[],
  range: CycleRange,
): T[] {
  return entries.filter((entry) => cycleContains(range, entry.date));
}

/** Total of the entries dated inside `range`. */
export function sumInRange(
  entries: readonly (Dated & Amount)[],
  range: CycleRange,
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

// ─── Summary ────────────────────────────────────────────────────────────────

/** Income, spending and what's left over a range. */
export type Totals = {
  incomePaise: Paise;
  spentPaise: Paise;
  /** Income minus spending (negative when overspent); null with no income. */
  leftPaise: Paise | null;
  /** Spending ÷ income ("Spent of income"); null with no income. */
  spentOfIncome: number | null;
  /** (Income − spending) ÷ income; null with no income. Negative when overspent. */
  savingsRate: number | null;
};

export function totalsForRange(
  range: CycleRange,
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

/**
 * The part of the previous cycle a cycle is compared with. A running cycle on day N is
 * compared with the first N days of the previous one (all of it if that's shorter); a
 * finished cycle with the whole previous cycle.
 */
export function comparisonRange(
  previous: CycleRange,
  current: CycleRange,
  today: CalendarDate,
): CycleRange {
  if (cycleStatus(current, today) === "finished") return previous;
  const day = Math.max(1, daysElapsed(current, today));
  const sameDay = addDays(previous.startDate, day - 1);
  return {
    startDate: previous.startDate,
    endDate: sameDay < previous.endDate ? sameDay : previous.endDate,
  };
}

export type MoneyDelta = {
  changePaise: Paise;
  /** Change ÷ the earlier amount (0.06 = up 6%); null when the earlier amount is zero. */
  ratio: number | null;
};

export function moneyDelta(current: Paise, previous: Paise): MoneyDelta {
  return {
    changePaise: current - previous,
    ratio: previous > 0 ? (current - previous) / previous : null,
  };
}

export type SummaryDeltas = {
  income: MoneyDelta;
  spent: MoneyDelta;
  /** Null unless both sides have income. */
  left: MoneyDelta | null;
  /** Change in savings rate as a ratio (−0.01 = down 1 pt); null unless both have income. */
  savingsRate: number | null;
};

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

export type CycleSummary = Totals & {
  status: CycleStatus;
  daysInCycle: number;
  /** Days so far, counting today. */
  daysElapsed: number;
  /** Days left after today. */
  daysLeft: number;
  /** Day N of the previous cycle the deltas compare with; null for a finished cycle. */
  comparedThroughDay: number | null;
  /** Null when there's no previous cycle. */
  deltas: SummaryDeltas | null;
  projection: Projection;
};

export type CycleSummaryInput = {
  cycle: CycleRange;
  /** The cycle right before it, if any. */
  previous?: CycleRange | null;
  today: CalendarDate;
  expenses: readonly AnalyticsExpense[];
  incomes: readonly AnalyticsIncome[];
};

/**
 * Everything the summary cards show for a cycle. "Left so far" while running, "Saved"
 * once finished: both are `leftPaise`.
 */
export function cycleSummary({
  cycle,
  previous,
  today,
  expenses,
  incomes,
}: CycleSummaryInput): CycleSummary {
  const totals = totalsForRange(cycle, expenses, incomes);
  const status = cycleStatus(cycle, today);
  const deltas = previous
    ? summaryDeltas(
        totals,
        totalsForRange(
          comparisonRange(previous, cycle, today),
          expenses,
          incomes,
        ),
      )
    : null;
  return {
    ...totals,
    status,
    daysInCycle: cycleLength(cycle),
    daysElapsed: daysElapsed(cycle, today),
    daysLeft: daysLeft(cycle, today),
    comparedThroughDay:
      status === "finished" ? null : Math.max(1, daysElapsed(cycle, today)),
    deltas,
    projection: projectSpending(cycle, today, totals.spentPaise),
  };
}

// ─── Projection ─────────────────────────────────────────────────────────────

export type Projection =
  /** Day 4 onwards of the running cycle. */
  | { kind: "ready"; projectedPaise: Paise }
  /** Days 1–3, or a cycle that hasn't started: "Not enough data yet". */
  | { kind: "not-enough-data" }
  /** Finished cycles have actual figures, not a projection. */
  | { kind: "finished" };

/**
 * Projection = (spent so far ÷ days elapsed) × days in cycle, rounded to the paisa.
 * Current cycle only, from day 4.
 */
export function projectSpending(
  cycle: CycleRange,
  today: CalendarDate,
  spentPaise: Paise,
): Projection {
  const status = cycleStatus(cycle, today);
  if (status === "finished") return { kind: "finished" };
  const elapsed = daysElapsed(cycle, today);
  if (status === "upcoming" || elapsed < PROJECTION_FROM_DAY) {
    return { kind: "not-enough-data" };
  }
  return {
    kind: "ready",
    projectedPaise: Math.round((spentPaise * cycleLength(cycle)) / elapsed),
  };
}

// ─── Budget and cycle progress ──────────────────────────────────────────────

export type BudgetStatus =
  /** The cycle has no budget. */
  | { kind: "none" }
  /** Spending is past the budget: "Over by ₹1,450". */
  | { kind: "over"; overPaise: Paise }
  /** Running, days 1–3: "Not enough data yet". */
  | { kind: "not-enough-data" }
  /** Running, projected to stay within the budget: "On track for ₹27,800". */
  | { kind: "on-track"; projectedPaise: Paise }
  /** Running, projected past the budget but not there yet: "Heading to ₹31,200". */
  | { kind: "heading-over"; projectedPaise: Paise }
  /** Finished within the budget: "Under by ₹2,000". */
  | { kind: "under"; underPaise: Paise };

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
      return { kind: "under", underPaise: budgetPaise - spentPaise };
    case "not-enough-data":
      return { kind: "not-enough-data" };
    case "ready":
      return projection.projectedPaise > budgetPaise
        ? { kind: "heading-over", projectedPaise: projection.projectedPaise }
        : { kind: "on-track", projectedPaise: projection.projectedPaise };
  }
}

export type CycleProgress = {
  /** Days left counting today ("9 days left"); 0 once the cycle is over. */
  daysLeftWithToday: number;
  /**
   * Share of the cycle already over: whole days before today ÷ days in cycle (day 23 of 31
   * is 22 ÷ 31 = 71%). 1 once finished, 0 before the start.
   */
  elapsedShare: number;
};

/** The time marker on the Home summary bar and the header's "N days left". */
export function cycleProgress(
  cycle: CycleRange,
  today: CalendarDate,
): CycleProgress {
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

// ─── Categories ─────────────────────────────────────────────────────────────

export type CategoryShare = {
  categoryId: string;
  amountPaise: Paise;
  /** Number of expenses. */
  count: number;
  /** Share of the range's spending. */
  shareOfSpending: number;
  /** Share of the range's income; null with no income. */
  shareOfIncome: number | null;
};

/**
 * Spending per category in a range, largest first, for the donut and its legend. Only
 * categories with spending appear. Pass the range's income for "% of income".
 */
export function categoryBreakdown(
  expenses: readonly AnalyticsExpense[],
  range: CycleRange,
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

export type CycleAmount<C extends CycleRange> = {
  cycle: C;
  amountPaise: Paise;
};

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

// ─── Daily spending ─────────────────────────────────────────────────────────

export type DailySpendingDay = {
  date: CalendarDate;
  /** 1-based day of the cycle. */
  day: number;
  amountPaise: Paise;
  isToday: boolean;
  /** After today: no spending yet (the chart shows projected bars). */
  isFuture: boolean;
};

export type DailySpending = {
  days: DailySpendingDay[];
  /** Spent so far ÷ days elapsed, rounded; null before the cycle starts. */
  averagePaise: Paise | null;
};

/** One entry per day of the cycle, for the daily bars and the "avg ₹800 a day" line. */
export function dailySpending(
  cycle: CycleRange,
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
  const length = cycleLength(cycle);
  const days: DailySpendingDay[] = [];
  for (let i = 0; i < length; i++) {
    const date = addDays(cycle.startDate, i);
    days.push({
      date,
      day: i + 1,
      amountPaise: byDate.get(date) ?? 0,
      isToday: date === today,
      isFuture: date > today,
    });
  }
  const elapsed = daysElapsed(cycle, today);
  return {
    days,
    averagePaise: elapsed > 0 ? Math.round(spent / elapsed) : null,
  };
}

// ─── Cycle trend and history ────────────────────────────────────────────────

export type CycleTrendPoint<C extends CycleRange> = {
  cycle: C;
  status: CycleStatus;
  incomePaise: Paise;
  spentPaise: Paise;
  /** Running cycle from day 4: where spending is heading. Null otherwise. */
  projectedPaise: Paise | null;
};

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

export type HistoryTotals = {
  /** Finished cycles that had income: the ones the totals cover. */
  cycleCount: number;
  /** Saved across those cycles (can be negative). */
  savedPaise: Paise;
  /** Income across those cycles. */
  incomePaise: Paise;
  /** Saved ÷ income across those cycles; null when there are none. */
  savingsRate: number | null;
};

/** One cycle's status and totals, as the history lists them. */
export type HistoryCycle = {
  status: CycleStatus;
  incomePaise: Paise;
  spentPaise: Paise;
};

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

function sortOldestFirst<C extends CycleRange>(cycles: readonly C[]): C[] {
  return [...cycles].sort((a, b) =>
    a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0,
  );
}

// ─── Payment methods and top expenses ───────────────────────────────────────

export type PaymentMethodShare = {
  method: PaymentMethod;
  amountPaise: Paise;
  /** Share of the range's spending. */
  share: number;
};

/** Spending per payment method in a range, largest first. Methods not used are left out. */
export function paymentMethodSplit(
  expenses: readonly AnalyticsExpense[],
  range: CycleRange,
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
  range: CycleRange,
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
