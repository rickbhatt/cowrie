import { listCategories } from "./categories";
import { getCycleInsights } from "./cycle-insights";
import { getCycleReport } from "./cycle-report";
import { getCycleForDate, setCycleBudget } from "./cycles";
import { NotFoundError } from "./errors";
import { addExpense, deleteExpense } from "./expenses";
import { addIncome } from "./incomes";
import { coverCycles, setupData } from "./test-utils";

const TODAY = "2026-11-16";

let food: string;
let travel: string;

/** Monthly cycles from the 25th; 25 Oct – 24 Nov is current (day 23 of 31). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-09-01");
  coverCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string, categoryId = food) =>
  addExpense({ amountPaise, date, categoryId, paymentMethod: "upi" });

describe("getCycleReport", () => {
  it("fills the current cycle's report from the database", async () => {
    await setup();
    const cycle = getCycleForDate(TODAY)!;
    setCycleBudget(cycle.id, 2_000_000);
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25", note: "Pay" });
    spend(800_000, "2026-10-26");
    spend(300_000, "2026-11-15", travel);
    const gone = spend(50_000, "2026-11-15", travel);
    deleteExpense(gone);
    spend(100_000, "2026-11-16", travel);
    spend(999_999, "2026-10-24"); // previous cycle

    const report = getCycleReport(cycle.id, TODAY);
    expect(report.cycle.id).toBe(cycle.id);
    expect(report.summary).toMatchObject({
      status: "running",
      leftLabel: "Left so far",
      incomePaise: 4_600_000,
      budgetPaise: 2_000_000,
      spentPaise: 1_200_000,
      leftPaise: 3_400_000,
      budgetUsed: 0.6,
    });
    expect(
      report.categories.map((c) => [c.category.id, c.amountPaise]),
    ).toEqual([
      [food, 800_000],
      [travel, 400_000],
    ]);
    expect(report.categories[0].category.name).toBeTruthy();
    expect(report.incomeSplit?.leftPaise).toBe(3_400_000);
    expect(
      report.statement.map((row) => [row.kind, row.date, row.amountPaise]),
    ).toEqual([
      ["credit", "2026-10-25", 4_600_000],
      ["debit", "2026-10-26", 800_000],
      ["debit", "2026-11-15", 300_000],
      ["debit", "2026-11-16", 100_000],
    ]);
    const first = report.statement[0];
    expect(first.kind === "credit" && first.entry.note).toBe("Pay");
    const second = report.statement[1];
    expect(second.kind === "debit" && second.entry.category.id).toBe(food);
  });

  it("matches the Insights numbers", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(800_000, "2026-10-26");
    spend(300_000, "2026-11-15", travel);

    const cycle = getCycleForDate(TODAY)!;
    const report = getCycleReport(cycle.id, TODAY);
    const insights = getCycleInsights(cycle.id, TODAY)!;
    expect(report.summary.spentPaise).toBe(insights.summary.spentPaise);
    expect(report.summary.leftPaise).toBe(insights.summary.leftPaise);
    expect(report.summary.projection).toEqual(insights.summary.projection);
    expect(
      report.categories.map(({ categoryId, amountPaise, shareOfSpending }) => ({
        categoryId,
        amountPaise,
        shareOfSpending,
      })),
    ).toEqual(
      insights.categories.map(
        ({ categoryId, amountPaise, shareOfSpending }) => ({
          categoryId,
          amountPaise,
          shareOfSpending,
        }),
      ),
    );
  });

  it("reports a finished cycle with no income or budget", async () => {
    await setup();
    const cycle = getCycleForDate("2026-10-01")!;
    setCycleBudget(cycle.id, null);
    spend(250_000, "2026-10-01");

    const report = getCycleReport(cycle.id, TODAY);
    expect(report.summary).toMatchObject({
      status: "finished",
      leftLabel: "Saved",
      leftPaise: null,
      budgetUsed: null,
      projection: { kind: "finished" },
    });
    expect(report.incomeSplit).toBeNull();
    expect(report.statement).toHaveLength(1);
  });

  it("throws for a cycle that doesn't exist", async () => {
    await setup();
    expect(() => getCycleReport("missing", TODAY)).toThrow(NotFoundError);
  });
});
