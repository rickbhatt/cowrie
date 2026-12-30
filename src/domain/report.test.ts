import type { PaymentMethod, ReportCycle } from "@/types";

import { buildCycleReport, incomeSplit, statementRows } from "./report";

/** 25 Oct – 24 Nov: 31 days. */
const CYCLE: ReportCycle = {
  startDate: "2026-10-25",
  endDate: "2026-11-24",
  budgetPaise: 2_000_000,
};
/** Day 23 of 31. */
const RUNNING = "2026-11-16";
const FINISHED = "2026-12-01";

let seq = 0;
const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n));

function expense(
  amountPaise: number,
  date: string,
  categoryId = "food",
  paymentMethod: PaymentMethod = "upi",
) {
  seq += 1;
  return {
    id: `e${seq}`,
    amountPaise,
    date,
    categoryId,
    paymentMethod,
    createdAt: at(seq),
  };
}

function income(amountPaise: number, date: string) {
  seq += 1;
  return { id: `i${seq}`, amountPaise, date, createdAt: at(seq) };
}

beforeEach(() => {
  seq = 0;
});

describe("buildCycleReport", () => {
  const expenses = () => [
    expense(800_000, "2026-10-26", "food"),
    expense(300_000, "2026-11-15", "travel"),
    expense(100_000, "2026-11-16", "travel"),
    expense(999_999, "2026-10-24", "food"), // previous cycle: left out
    expense(999_999, "2026-11-25", "food"), // next cycle: left out
  ];
  const incomes = () => [
    income(4_000_000, "2026-10-25"),
    income(600_000, "2026-11-01"),
    income(999_999, "2026-10-24"), // left out
  ];

  it("summarises a running cycle", () => {
    const report = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(report.cycle).toBe(CYCLE);
    expect(report.summary).toEqual({
      period: "cycles",
      tracksIncome: true,
      status: "running",
      daysInCycle: 31,
      daysElapsed: 23,
      incomePaise: 4_600_000,
      budgetPaise: 2_000_000,
      spentPaise: 1_200_000,
      leftPaise: 3_400_000,
      leftLabel: "Left so far",
      spentOfIncome: 1_200_000 / 4_600_000,
      savingsRate: 3_400_000 / 4_600_000,
      budgetUsed: 0.6,
      budget: {
        kind: "on-track",
        projectedPaise: Math.round((1_200_000 * 31) / 23),
      },
      projection: {
        kind: "ready",
        projectedPaise: Math.round((1_200_000 * 31) / 23),
      },
    });
  });

  it("says Saved and has no projection once finished", () => {
    const { summary } = buildCycleReport({
      cycle: CYCLE,
      today: FINISHED,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(summary.status).toBe("finished");
    expect(summary.leftLabel).toBe("Saved");
    expect(summary.leftPaise).toBe(3_400_000);
    expect(summary.daysElapsed).toBe(31);
    expect(summary.projection).toEqual({ kind: "finished" });
    expect(summary.budget).toEqual({ kind: "under", underPaise: 800_000 });
  });

  it("has no projection before day 4 of the running cycle", () => {
    const { summary } = buildCycleReport({
      cycle: CYCLE,
      today: "2026-10-27", // day 3
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(summary.projection).toEqual({ kind: "not-enough-data" });
    expect(summary.budget).toEqual({ kind: "not-enough-data" });

    const day4 = buildCycleReport({
      cycle: CYCLE,
      today: "2026-10-28",
      expenses: expenses().slice(0, 1), // only what's been spent by day 4
      incomes: incomes(),
    });
    expect(day4.summary.projection).toEqual({
      kind: "ready",
      projectedPaise: Math.round((800_000 * 31) / 4),
    });
  });

  it("splits spending by category with its share", () => {
    const { categories } = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(
      categories.map((c) => [c.categoryId, c.amountPaise, c.count]),
    ).toEqual([
      ["food", 800_000, 1],
      ["travel", 400_000, 2],
    ]);
    expect(categories[0].shareOfSpending).toBeCloseTo(2 / 3);
    expect(categories[1].shareOfSpending).toBeCloseTo(1 / 3);
    expect(categories[0].shareOfIncome).toBeCloseTo(800_000 / 4_600_000);
  });

  it("splits the income into spent and left", () => {
    const report = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(report.incomeSplit).toEqual({
      incomePaise: 4_600_000,
      spentPaise: 1_200_000,
      leftPaise: 3_400_000,
      overspentPaise: 0,
      spentShare: 1_200_000 / 4_600_000,
      leftShare: 3_400_000 / 4_600_000,
    });
  });

  it("lists every entry in the cycle oldest first, debits and credits", () => {
    const { statement } = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(
      statement.map((row) => [row.kind, row.date, row.amountPaise]),
    ).toEqual([
      ["credit", "2026-10-25", 4_000_000],
      ["debit", "2026-10-26", 800_000],
      ["credit", "2026-11-01", 600_000],
      ["debit", "2026-11-15", 300_000],
      ["debit", "2026-11-16", 100_000],
    ]);
    expect(statement[1].entry).toMatchObject({ id: "e1", categoryId: "food" });
  });

  it("leaves income figures empty with no income", () => {
    const report = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: expenses(),
      incomes: [],
    });
    expect(report.summary.incomePaise).toBe(0);
    expect(report.summary.leftPaise).toBeNull();
    expect(report.summary.spentOfIncome).toBeNull();
    expect(report.summary.savingsRate).toBeNull();
    expect(report.incomeSplit).toBeNull();
    expect(report.categories[0].shareOfIncome).toBeNull();
    expect(report.statement.every((row) => row.kind === "debit")).toBe(true);
  });

  it("leaves budget figures empty with no budget", () => {
    const { summary } = buildCycleReport({
      cycle: { ...CYCLE, budgetPaise: null },
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(summary.budgetPaise).toBeNull();
    expect(summary.budgetUsed).toBeNull();
    expect(summary.budget).toEqual({ kind: "none" });
  });

  it("reports budget use past 100% when over", () => {
    const { summary } = buildCycleReport({
      cycle: { ...CYCLE, budgetPaise: 1_000_000 },
      today: RUNNING,
      expenses: expenses(),
      incomes: incomes(),
    });
    expect(summary.budgetUsed).toBeCloseTo(1.2);
    expect(summary.budget).toEqual({ kind: "over", overPaise: 200_000 });
  });

  it("handles an empty cycle", () => {
    const report = buildCycleReport({
      cycle: CYCLE,
      today: RUNNING,
      expenses: [],
      incomes: [],
    });
    expect(report.summary.spentPaise).toBe(0);
    expect(report.summary.budgetUsed).toBe(0);
    expect(report.categories).toEqual([]);
    expect(report.incomeSplit).toBeNull();
    expect(report.statement).toEqual([]);
  });
});

describe("incomeSplit", () => {
  it("is null with no income", () => {
    expect(incomeSplit(0, 50_000)).toBeNull();
  });

  it("caps spent at the whole income when overspent", () => {
    expect(incomeSplit(100_000, 150_000)).toEqual({
      incomePaise: 100_000,
      spentPaise: 150_000,
      leftPaise: 0,
      overspentPaise: 50_000,
      spentShare: 1,
      leftShare: 0,
    });
  });

  it("is all left with no spending", () => {
    expect(incomeSplit(100_000, 0)).toMatchObject({
      leftPaise: 100_000,
      spentShare: 0,
      leftShare: 1,
    });
  });
});

describe("statementRows", () => {
  it("keeps same-day entries in the order they were added", () => {
    const first = income(500_000, "2026-11-01");
    const second = expense(20_000, "2026-11-01");
    const third = income(10_000, "2026-11-01");
    // Passed newest first, as the queries return them.
    const rows = statementRows([second], [third, first]);
    expect(rows.map((r) => r.entry.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
  });
});
