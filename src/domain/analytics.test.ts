import type {
  AnalyticsExpense,
  AnalyticsIncome,
  CycleRange,
  PaymentMethod,
} from "@/types";

import {
  budgetStatus,
  budgetUse,
  categoryBreakdown,
  categoryTrend,
  cycleProgress,
  cycleStatus,
  cycleSummary,
  cycleTrend,
  dailySpending,
  formatPercent,
  formatSpentOfIncome,
  formatPoints,
  historySpending,
  historyTotals,
  moneyDelta,
  mostUsedCategories,
  paymentMethodSplit,
  projectSpending,
  suggestedIncome,
  sumInRange,
  topExpenses,
  totalsForRange,
} from "./analytics";

const range = (startDate: string, endDate: string): CycleRange => ({
  startDate,
  endDate,
});

/** 25 Oct – 24 Nov: 31 days. */
const CURRENT = range("2026-10-25", "2026-11-24");
/** 25 Sep – 24 Oct: 30 days. */
const PREVIOUS = range("2026-09-25", "2026-10-24");

let nextId = 0;
function expense(
  date: string,
  rupees: number,
  categoryId = "food",
  paymentMethod: PaymentMethod = "upi",
): AnalyticsExpense {
  nextId += 1;
  return {
    id: `e${String(nextId).padStart(3, "0")}`,
    amountPaise: rupees * 100,
    date,
    categoryId,
    paymentMethod,
  };
}

const income = (date: string, rupees: number): AnalyticsIncome => ({
  amountPaise: rupees * 100,
  date,
});

describe("cycleStatus", () => {
  it("is upcoming, running or finished by today", () => {
    expect(cycleStatus(CURRENT, "2026-10-24")).toBe("upcoming");
    expect(cycleStatus(CURRENT, "2026-10-25")).toBe("running");
    expect(cycleStatus(CURRENT, "2026-11-24")).toBe("running");
    expect(cycleStatus(CURRENT, "2026-11-25")).toBe("finished");
  });
});

describe("sumInRange", () => {
  it("counts both ends and nothing outside", () => {
    const entries = [
      expense("2026-10-24", 1),
      expense("2026-10-25", 10),
      expense("2026-11-24", 100),
      expense("2026-11-25", 1000),
    ];
    expect(sumInRange(entries, CURRENT)).toBe(11000);
  });

  it("is 0 with no entries", () => {
    expect(sumInRange([], CURRENT)).toBe(0);
  });
});

describe("totalsForRange", () => {
  it("computes left, spent of income and savings rate", () => {
    const totals = totalsForRange(
      CURRENT,
      [expense("2026-10-26", 18400)],
      [income("2026-10-25", 46000)],
    );
    expect(totals).toEqual({
      incomePaise: 4600000,
      spentPaise: 1840000,
      leftPaise: 2760000,
      spentOfIncome: 0.4,
      savingsRate: 0.6,
    });
  });

  it("returns null for income-based metrics with no income", () => {
    const totals = totalsForRange(CURRENT, [expense("2026-10-26", 650)], []);
    expect(totals).toEqual({
      incomePaise: 0,
      spentPaise: 65000,
      leftPaise: null,
      spentOfIncome: null,
      savingsRate: null,
    });
  });

  it("handles an empty cycle", () => {
    expect(totalsForRange(CURRENT, [], [])).toEqual({
      incomePaise: 0,
      spentPaise: 0,
      leftPaise: null,
      spentOfIncome: null,
      savingsRate: null,
    });
  });

  it("goes negative when overspent", () => {
    const totals = totalsForRange(
      CURRENT,
      [expense("2026-10-26", 12000)],
      [income("2026-10-25", 10000)],
    );
    expect(totals.leftPaise).toBe(-200000);
    expect(totals.savingsRate).toBeCloseTo(-0.2);
    expect(totals.spentOfIncome).toBeCloseTo(1.2);
  });
});

describe("moneyDelta", () => {
  it("gives the change and its ratio", () => {
    expect(moneyDelta(106, 100)).toEqual({ changePaise: 6, ratio: 0.06 });
    expect(moneyDelta(88, 100)).toEqual({ changePaise: -12, ratio: -0.12 });
  });

  it("has no ratio when the earlier amount is zero", () => {
    expect(moneyDelta(500, 0)).toEqual({ changePaise: 500, ratio: null });
  });
});

describe("projectSpending", () => {
  it("says not enough data on days 1–3", () => {
    expect(projectSpending(CURRENT, "2026-10-25", 10000)).toEqual({
      kind: "not-enough-data",
    });
    expect(projectSpending(CURRENT, "2026-10-27", 10000)).toEqual({
      kind: "not-enough-data",
    });
  });

  it("projects from day 4", () => {
    // ₹400 over 4 days → ₹100 a day × 31 days.
    expect(projectSpending(CURRENT, "2026-10-28", 40000)).toEqual({
      kind: "ready",
      projectedPaise: 310000,
    });
  });

  it("projects the actual total on the last day", () => {
    expect(projectSpending(CURRENT, "2026-11-24", 1234567)).toEqual({
      kind: "ready",
      projectedPaise: 1234567,
    });
  });

  it("rounds to the paisa", () => {
    // ₹18,400 over 23 days × 31.
    expect(projectSpending(CURRENT, "2026-11-16", 1840000)).toEqual({
      kind: "ready",
      projectedPaise: Math.round((1840000 * 31) / 23),
    });
  });

  it("projects zero for a running cycle with no spending", () => {
    expect(projectSpending(CURRENT, "2026-11-01", 0)).toEqual({
      kind: "ready",
      projectedPaise: 0,
    });
  });

  it("has no projection for a finished cycle", () => {
    expect(projectSpending(CURRENT, "2026-11-25", 1000)).toEqual({
      kind: "finished",
    });
  });

  it("has no projection before the cycle starts", () => {
    expect(projectSpending(CURRENT, "2026-10-01", 0)).toEqual({
      kind: "not-enough-data",
    });
  });
});

describe("cycleSummary", () => {
  const expenses = [
    // Previous cycle: ₹1,000 in its first 23 days, ₹5,000 after.
    expense("2026-09-26", 1000),
    expense("2026-10-20", 5000),
    // Current cycle.
    expense("2026-10-26", 600),
    expense("2026-11-10", 460),
  ];
  const incomes = [income("2026-09-25", 45000), income("2026-10-25", 46000)];

  it("compares a running cycle with the whole of the last one", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-16",
      expenses,
      incomes,
    });
    expect(summary).toMatchObject({
      status: "running",
      incomePaise: 4600000,
      spentPaise: 106000,
      leftPaise: 4494000,
      daysInCycle: 31,
      daysElapsed: 23,
      daysLeft: 8,
      projection: {
        kind: "ready",
        projectedPaise: Math.round((106000 * 31) / 23),
      },
    });
    expect(summary.deltas?.income.changePaise).toBe(100000);
    expect(summary.deltas?.income.ratio).toBeCloseTo(1000 / 45000);
    // ₹1,060 so far against all ₹6,000 of last cycle, not just its first 23 days.
    expect(summary.deltas?.spent.changePaise).toBe(106000 - 600000);
    expect(summary.deltas?.spent.ratio).toBeCloseTo((1060 - 6000) / 6000);
    expect(summary.deltas?.savingsRate).toBeCloseTo(
      (46000 - 1060) / 46000 - (45000 - 6000) / 45000,
    );
  });

  it("compares a finished cycle with the whole previous cycle", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-30",
      expenses,
      incomes,
    });
    expect(summary.status).toBe("finished");
    expect(summary.daysLeft).toBe(0);
    expect(summary.daysElapsed).toBe(31);
    expect(summary.projection).toEqual({ kind: "finished" });
    // ₹1,060 against all ₹6,000 of the previous cycle.
    expect(summary.deltas?.spent.changePaise).toBe(106000 - 600000);
    expect(summary.deltas?.left).toEqual({
      changePaise: 4494000 - 3900000,
      ratio: (4494000 - 3900000) / 3900000,
    });
  });

  it("treats the last day as running", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-24",
      expenses,
      incomes,
    });
    expect(summary.status).toBe("running");
    expect(summary.daysLeft).toBe(0);
    expect(summary.projection).toEqual({
      kind: "ready",
      projectedPaise: 106000,
    });
    expect(summary.deltas?.spent.changePaise).toBe(106000 - 600000);
  });

  it("says not enough data on days 1–3", () => {
    for (const today of ["2026-10-25", "2026-10-26", "2026-10-27"]) {
      const summary = cycleSummary({
        cycle: CURRENT,
        previous: PREVIOUS,
        today,
        expenses,
        incomes,
      });
      expect(summary.projection).toEqual({ kind: "not-enough-data" });
    }
  });

  it("has no deltas without a previous cycle", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      today: "2026-11-16",
      expenses,
      incomes,
    });
    expect(summary.deltas).toBeNull();
  });

  it("keeps income-based metrics and deltas null with no income", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-16",
      expenses,
      incomes: [income("2026-09-25", 45000)],
    });
    expect(summary.leftPaise).toBeNull();
    expect(summary.spentOfIncome).toBeNull();
    expect(summary.savingsRate).toBeNull();
    expect(summary.deltas?.left).toBeNull();
    expect(summary.deltas?.savingsRate).toBeNull();
    expect(summary.deltas?.income).toEqual({
      changePaise: -4500000,
      ratio: -1,
    });
  });

  it("handles an empty cycle and an empty previous cycle", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-01",
      expenses: [],
      incomes: [],
    });
    expect(summary).toMatchObject({
      incomePaise: 0,
      spentPaise: 0,
      leftPaise: null,
      savingsRate: null,
      projection: { kind: "ready", projectedPaise: 0 },
      deltas: {
        income: { changePaise: 0, ratio: null },
        spent: { changePaise: 0, ratio: null },
        left: null,
        savingsRate: null,
      },
    });
  });
});

describe("categoryBreakdown", () => {
  const expenses = [
    expense("2026-10-25", 8000, "rent"),
    expense("2026-10-26", 300, "food"),
    expense("2026-10-27", 120, "food"),
    expense("2026-10-27", 80, "transport"),
    expense("2026-09-30", 9999, "shopping"), // previous cycle
  ];

  it("gives each category's share of spending and income, largest first", () => {
    expect(categoryBreakdown(expenses, CURRENT, 1000000)).toEqual([
      {
        categoryId: "rent",
        amountPaise: 800000,
        count: 1,
        shareOfSpending: 800000 / 850000,
        shareOfIncome: 0.8,
      },
      {
        categoryId: "food",
        amountPaise: 42000,
        count: 2,
        shareOfSpending: 42000 / 850000,
        shareOfIncome: 0.042,
      },
      {
        categoryId: "transport",
        amountPaise: 8000,
        count: 1,
        shareOfSpending: 8000 / 850000,
        shareOfIncome: 0.008,
      },
    ]);
  });

  it("has no share of income with no income", () => {
    const rows = categoryBreakdown(expenses, CURRENT, 0);
    expect(rows.map((row) => row.shareOfIncome)).toEqual([null, null, null]);
  });

  it("is empty for an empty cycle", () => {
    expect(categoryBreakdown([], CURRENT, 1000)).toEqual([]);
  });
});

describe("categoryTrend", () => {
  it("gives a category's spending per cycle, oldest first", () => {
    const cycles = [CURRENT, PREVIOUS]; // newest first, as the data layer lists them
    const expenses = [
      expense("2026-10-01", 3690, "food"),
      expense("2026-10-30", 3240, "food"),
      expense("2026-10-30", 500, "rent"),
    ];
    expect(categoryTrend(cycles, "food", expenses)).toEqual([
      { cycle: PREVIOUS, amountPaise: 369000 },
      { cycle: CURRENT, amountPaise: 324000 },
    ]);
  });

  it("gives zeros for a category with no spending", () => {
    expect(categoryTrend([PREVIOUS, CURRENT], "food", [])).toEqual([
      { cycle: PREVIOUS, amountPaise: 0 },
      { cycle: CURRENT, amountPaise: 0 },
    ]);
  });
});

describe("mostUsedCategories", () => {
  it("orders by count, then by most recent use", () => {
    const expenses = [
      expense("2026-11-01", 10, "food"),
      expense("2026-11-02", 10, "food"),
      expense("2026-11-01", 10, "transport"),
      expense("2026-11-05", 10, "groceries"),
      expense("2026-11-03", 10, "rent"),
    ];
    expect(mostUsedCategories(expenses)).toEqual([
      "food",
      "groceries",
      "rent",
      "transport",
    ]);
    expect(mostUsedCategories(expenses, 2)).toEqual(["food", "groceries"]);
  });

  it("is empty with no expenses", () => {
    expect(mostUsedCategories([])).toEqual([]);
  });
});

describe("dailySpending", () => {
  const expenses = [
    expense("2026-10-25", 8000),
    expense("2026-10-25", 420),
    expense("2026-10-27", 185),
    expense("2026-11-25", 999), // next cycle
  ];

  it("has one entry per day with today and future days marked", () => {
    const { days, averagePaise } = dailySpending(
      CURRENT,
      "2026-10-27",
      expenses,
    );
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({
      date: "2026-10-25",
      day: 1,
      amountPaise: 842000,
      isToday: false,
      isFuture: false,
    });
    expect(days[1]?.amountPaise).toBe(0);
    expect(days[2]).toMatchObject({ day: 3, isToday: true, isFuture: false });
    expect(days[3]).toMatchObject({ day: 4, isToday: false, isFuture: true });
    expect(days[30]).toMatchObject({ date: "2026-11-24", day: 31 });
    expect(averagePaise).toBe(Math.round(860500 / 3));
  });

  it("averages over the whole cycle once it's finished", () => {
    const { days, averagePaise } = dailySpending(
      CURRENT,
      "2026-12-10",
      expenses,
    );
    expect(days.some((day) => day.isFuture || day.isToday)).toBe(false);
    expect(averagePaise).toBe(Math.round(860500 / 31));
  });

  it("averages zero for an empty running cycle", () => {
    expect(dailySpending(CURRENT, "2026-10-25", []).averagePaise).toBe(0);
  });

  it("has no average before the cycle starts", () => {
    expect(dailySpending(CURRENT, "2026-10-01", []).averagePaise).toBeNull();
  });
});

describe("cycleTrend", () => {
  const cycles = [
    range("2026-04-25", "2026-05-24"),
    range("2026-05-25", "2026-06-24"),
    range("2026-06-25", "2026-07-24"),
    range("2026-07-25", "2026-08-24"),
    range("2026-08-25", "2026-09-24"),
    PREVIOUS,
    CURRENT,
  ];
  const expenses = [
    expense("2026-05-01", 1), // oldest cycle: left out
    expense("2026-10-01", 30800),
    expense("2026-10-26", 18400),
  ];
  const incomes = [income("2026-09-25", 48000), income("2026-10-25", 46000)];

  it("gives the last six started cycles, oldest first, with a projection for the running one", () => {
    const points = cycleTrend(
      [...cycles].reverse(),
      "2026-11-16",
      expenses,
      incomes,
    );
    expect(points.map((p) => p.cycle.startDate)).toEqual([
      "2026-05-25",
      "2026-06-25",
      "2026-07-25",
      "2026-08-25",
      "2026-09-25",
      "2026-10-25",
    ]);
    expect(points[4]).toEqual({
      cycle: PREVIOUS,
      status: "finished",
      incomePaise: 4800000,
      spentPaise: 3080000,
      projectedPaise: null,
    });
    expect(points[5]).toEqual({
      cycle: CURRENT,
      status: "running",
      incomePaise: 4600000,
      spentPaise: 1840000,
      projectedPaise: Math.round((1840000 * 31) / 23),
    });
  });

  it("has no projection for the running cycle before day 4", () => {
    const points = cycleTrend(cycles, "2026-10-26", expenses, incomes);
    expect(points.at(-1)?.projectedPaise).toBeNull();
  });

  it("leaves out cycles that haven't started and honours the count", () => {
    const later = range("2026-11-25", "2026-12-24");
    const points = cycleTrend([...cycles, later], "2026-11-16", [], [], 2);
    expect(points.map((p) => p.cycle)).toEqual([PREVIOUS, CURRENT]);
  });

  it("is empty with no cycles", () => {
    expect(cycleTrend([], "2026-11-16", [], [])).toEqual([]);
  });
});

describe("historyTotals", () => {
  /** Amounts in rupees. */
  const row = (
    status: "running" | "finished",
    income: number,
    spent: number,
  ) => ({ status, incomePaise: income * 100, spentPaise: spent * 100 });

  it("covers finished cycles with income only", () => {
    const totals = historyTotals([
      row("running", 46000, 100),
      row("finished", 48000, 30800),
      row("finished", 45500, 29400),
      row("finished", 0, 5000), // no income
    ]);
    expect(totals.cycleCount).toBe(2);
    expect(totals.savedPaise).toBe(1720000 + 1610000);
    expect(totals.incomePaise).toBe(4800000 + 4550000);
    expect(totals.savingsRate).toBeCloseTo((17200 + 16100) / (48000 + 45500));
  });

  it("weights the rate by income, so a small cycle can't swing it", () => {
    const totals = historyTotals([
      row("finished", 50000, 30000),
      row("finished", 2000, 10000),
    ]);
    // 40% and −400% per cycle: their mean would be −180%.
    expect(totals.savedPaise).toBe(2000000 - 800000);
    expect(totals.savingsRate).toBeCloseTo(12000 / 52000);
  });

  it("counts an overspent cycle as negative savings", () => {
    const totals = historyTotals([row("finished", 10000, 12000)]);
    expect(totals.savedPaise).toBe(-200000);
    expect(totals.savingsRate).toBeCloseTo(-0.2);
  });

  it("has no rate with no finished cycles", () => {
    expect(historyTotals([row("running", 46000, 100)])).toEqual({
      cycleCount: 0,
      savedPaise: 0,
      incomePaise: 0,
      savingsRate: null,
    });
  });
});

describe("paymentMethodSplit", () => {
  it("gives each used method's share, largest first", () => {
    const expenses = [
      expense("2026-10-26", 9580, "food", "upi"),
      expense("2026-10-27", 4970, "food", "card"),
      expense("2026-10-28", 1090, "food", "cash"),
      expense("2026-10-29", 2760, "food", "bank"),
      expense("2026-09-29", 5000, "food", "cash"), // previous cycle
    ];
    expect(paymentMethodSplit(expenses, CURRENT)).toEqual([
      { method: "upi", amountPaise: 958000, share: 958000 / 1840000 },
      { method: "card", amountPaise: 497000, share: 497000 / 1840000 },
      { method: "bank", amountPaise: 276000, share: 276000 / 1840000 },
      { method: "cash", amountPaise: 109000, share: 109000 / 1840000 },
    ]);
  });

  it("keeps the usual order on ties and leaves out unused methods", () => {
    const expenses = [
      expense("2026-10-26", 100, "food", "bank"),
      expense("2026-10-26", 100, "food", "cash"),
    ];
    expect(paymentMethodSplit(expenses, CURRENT)).toEqual([
      { method: "cash", amountPaise: 10000, share: 0.5 },
      { method: "bank", amountPaise: 10000, share: 0.5 },
    ]);
  });

  it("is empty for an empty cycle", () => {
    expect(paymentMethodSplit([], CURRENT)).toEqual([]);
  });
});

describe("topExpenses", () => {
  it("gives the five largest in the range, newest first on ties", () => {
    const rent = expense("2026-10-25", 8000, "rent");
    const groceries = expense("2026-11-14", 2340);
    const bill = expense("2026-11-13", 1250);
    const tshirt = expense("2026-11-13", 760);
    const dinnerNew = expense("2026-11-06", 720);
    const dinnerOld = expense("2026-11-01", 720);
    const chai = expense("2026-11-16", 30);
    const outside = expense("2026-10-20", 50000);
    expect(
      topExpenses(
        [chai, dinnerOld, rent, outside, tshirt, groceries, dinnerNew, bill],
        CURRENT,
      ),
    ).toEqual([rent, groceries, bill, tshirt, dinnerNew]);
  });

  it("keeps the extra fields of the rows passed in", () => {
    const row = { ...expense("2026-11-01", 10), note: "Chai" };
    expect(topExpenses([row], CURRENT)[0]?.note).toBe("Chai");
  });

  it("is empty for an empty cycle", () => {
    expect(topExpenses([], CURRENT)).toEqual([]);
  });
});

describe("formatPercent", () => {
  it("rounds to a whole percent", () => {
    expect(formatPercent(0.4)).toBe("40%");
    expect(formatPercent(0.4349)).toBe("43%");
    expect(formatPercent(1)).toBe("100%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("shows small shares as <1%", () => {
    expect(formatPercent(0.0049)).toBe("<1%");
    expect(formatPercent(0.005)).toBe("1%");
  });

  it("keeps the sign of negative rates", () => {
    expect(formatPercent(-0.12)).toBe("-12%");
    expect(formatPercent(-0.001)).toBe("0%");
  });
});

describe("formatSpentOfIncome", () => {
  it("rounds like formatPercent away from 100%", () => {
    expect(formatSpentOfIncome(0)).toBe("0%");
    expect(formatSpentOfIncome(0.004)).toBe("<1%");
    expect(formatSpentOfIncome(0.4349)).toBe("43%");
    expect(formatSpentOfIncome(1.46)).toBe("146%");
  });

  it("shows 100% only when spending equals income", () => {
    expect(formatSpentOfIncome(1)).toBe("100%");
    expect(formatSpentOfIncome(1.004)).toBe("101%");
    expect(formatSpentOfIncome(1.0049)).toBe("101%");
    expect(formatSpentOfIncome(0.996)).toBe("99%");
    expect(formatSpentOfIncome(0.9951)).toBe("99%");
  });
});

describe("formatPoints", () => {
  it("gives whole points, unsigned", () => {
    expect(formatPoints(0.01)).toBe("1 pt");
    expect(formatPoints(-0.012)).toBe("1 pt");
    expect(formatPoints(0.034)).toBe("3 pts");
    expect(formatPoints(0)).toBe("0 pts");
  });
});

describe("budgetStatus", () => {
  const ready = (projectedPaise: number) =>
    ({ kind: "ready", projectedPaise }) as const;

  it("is none without a budget", () => {
    expect(budgetStatus(null, 500, ready(900))).toEqual({ kind: "none" });
  });

  it("is on track when the projection stays within the budget", () => {
    expect(budgetStatus(3_000_000, 1_840_000, ready(2_780_000))).toEqual({
      kind: "on-track",
      projectedPaise: 2_780_000,
    });
    expect(budgetStatus(1000, 500, ready(1000)).kind).toBe("on-track");
  });

  it("is heading over when the projection passes the budget", () => {
    expect(budgetStatus(3_000_000, 2_410_000, ready(3_120_000))).toEqual({
      kind: "heading-over",
      projectedPaise: 3_120_000,
    });
  });

  it("is over once spending passes the budget, in any state", () => {
    const over = { kind: "over", overPaise: 145_000 };
    expect(budgetStatus(3_000_000, 3_145_000, ready(4_000_000))).toEqual(over);
    expect(
      budgetStatus(3_000_000, 3_145_000, { kind: "not-enough-data" }),
    ).toEqual(over);
    expect(budgetStatus(3_000_000, 3_145_000, { kind: "finished" })).toEqual(
      over,
    );
  });

  it("is not enough data early in the cycle", () => {
    expect(
      budgetStatus(3_000_000, 65_000, { kind: "not-enough-data" }),
    ).toEqual({ kind: "not-enough-data" });
  });

  it("is under for a finished cycle within the budget", () => {
    expect(budgetStatus(3_000_000, 2_800_000, { kind: "finished" })).toEqual({
      kind: "under",
      underPaise: 200_000,
    });
    expect(budgetStatus(1000, 1000, { kind: "finished" })).toEqual({
      kind: "under",
      underPaise: 0,
    });
  });
});

describe("cycleProgress", () => {
  it("counts today in the days left and only whole days before it as gone", () => {
    // Day 23 of 31: 9 days left (16–24 Nov), 22 ÷ 31 gone.
    expect(cycleProgress(CURRENT, "2026-11-16")).toEqual({
      daysLeftWithToday: 9,
      elapsedShare: 22 / 31,
    });
  });

  it("starts at zero gone and ends with one day left", () => {
    expect(cycleProgress(CURRENT, "2026-10-25")).toEqual({
      daysLeftWithToday: 31,
      elapsedShare: 0,
    });
    expect(cycleProgress(CURRENT, "2026-11-24")).toEqual({
      daysLeftWithToday: 1,
      elapsedShare: 30 / 31,
    });
  });

  it("is complete once finished and untouched before it starts", () => {
    expect(cycleProgress(PREVIOUS, "2026-11-16")).toEqual({
      daysLeftWithToday: 0,
      elapsedShare: 1,
    });
    expect(cycleProgress(CURRENT, "2026-10-01")).toEqual({
      daysLeftWithToday: 31,
      elapsedShare: 0,
    });
  });
});

describe("suggestedIncome", () => {
  const income = (date: string, amountPaise: number) => ({ date, amountPaise });

  it("is the largest income in the given cycle", () => {
    const incomes = [
      income("2026-09-25", 4_000_000),
      income("2026-10-10", 600_000),
      income("2026-10-25", 9_000_000), // the next cycle: ignored
    ];
    expect(suggestedIncome(incomes, PREVIOUS)).toBe(4_000_000);
  });

  it("is null when the cycle had no income", () => {
    expect(suggestedIncome([income("2026-10-25", 100)], PREVIOUS)).toBeNull();
    expect(suggestedIncome([], PREVIOUS)).toBeNull();
  });
});

describe("open-ended periods (Cycles off, no end date)", () => {
  const open = { startDate: "2026-12-03", endDate: null };

  it("run from their start and never finish", () => {
    expect(cycleStatus(open, "2026-12-02")).toBe("upcoming");
    expect(cycleStatus(open, "2026-12-03")).toBe("running");
    expect(cycleStatus(open, "2030-01-01")).toBe("running");
  });

  it("have no projection; the budget still warns once it's passed", () => {
    const projection = projectSpending(open, "2026-12-20", 40_000);
    expect(projection).toEqual({ kind: "open-ended" });
    expect(budgetStatus(50_000, 40_000, projection)).toEqual({
      kind: "under",
      underPaise: 10_000,
    });
    expect(budgetStatus(50_000, 60_000, projection)).toEqual({
      kind: "over",
      overPaise: 10_000,
    });
    expect(budgetStatus(null, 40_000, projection)).toEqual({ kind: "none" });
  });

  it("count every entry from their start", () => {
    const entries = ["2026-12-02", "2026-12-03", "2027-06-01"].map((date) => ({
      date,
      amountPaise: 100,
    }));
    expect(sumInRange(entries, open)).toBe(200);
  });
});

describe("budgetUse", () => {
  it("gives the share used and what's left, below zero once over", () => {
    expect(budgetUse(50_000, 20_000)).toEqual({
      leftPaise: 30_000,
      spentOfBudget: 0.4,
    });
    expect(budgetUse(50_000, 60_000)).toEqual({
      leftPaise: -10_000,
      spentOfBudget: 1.2,
    });
  });

  it("has nothing to measure without a budget", () => {
    expect(budgetUse(null, 20_000)).toEqual({
      leftPaise: null,
      spentOfBudget: null,
    });
    expect(budgetUse(0, 20_000).spentOfBudget).toBeNull();
  });
});

describe("a period's summary, progress and daily spending", () => {
  const open = { startDate: "2026-12-03", endDate: null };
  const spent = (date: string, amountPaise = 100): AnalyticsExpense => ({
    id: date,
    date,
    amountPaise,
    categoryId: "food",
    paymentMethod: "upi",
  });

  it("have no length, days left or progress with no end date", () => {
    const summary = cycleSummary({
      cycle: open,
      today: "2026-12-06",
      expenses: [],
      incomes: [],
    });
    expect(summary).toMatchObject({
      status: "running",
      daysElapsed: 4,
      daysInCycle: null,
      daysLeft: null,
    });
    expect(cycleProgress(open, "2026-12-06")).toBeNull();
  });

  it("chart an open period up to today", () => {
    const daily = dailySpending(open, "2026-12-06", [spent("2026-12-04")]);
    expect(daily.days.map((d) => d.date)).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(daily.lastDays).toBeNull();
    expect(daily.averagePaise).toBe(25);
  });

  it("chart only the latest 30 days of a long period, averaging all of it", () => {
    // Day 100 of the period.
    const today = "2027-03-12";
    const daily = dailySpending(open, today, [
      spent("2026-12-03", 9_000),
      spent(today, 1_000),
    ]);
    expect(daily.lastDays).toBe(30);
    expect(daily.days).toHaveLength(30);
    expect(daily.days.at(-1)?.date).toBe(today);
    expect(daily.averagePaise).toBe(100);
  });
});

describe("historySpending", () => {
  const cycle = (status: "finished" | "running", spentPaise: number) => ({
    status,
    spentPaise,
    incomePaise: 0,
  });

  it("averages the finished cycles only", () => {
    expect(
      historySpending([
        cycle("running", 999),
        cycle("finished", 300),
        cycle("finished", 100),
      ]),
    ).toEqual({ cycleCount: 2, spentPaise: 400, averagePaise: 200 });
  });

  it("has no average before the first cycle finishes", () => {
    expect(historySpending([cycle("running", 999)])).toEqual({
      cycleCount: 0,
      spentPaise: 0,
      averagePaise: null,
    });
  });
});
