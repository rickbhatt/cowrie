import { act, renderHook } from "@testing-library/react-native";

import { listCategories } from "./categories";
import { getCycleInsights, useCycleInsights } from "./cycle-insights";
import { getCycleForDate } from "./cycles";
import { addExpense, deleteExpense } from "./expenses";
import { addIncome } from "./incomes";
import { coverCycles, setupData } from "./test-utils";

const TODAY = "2026-11-16";

let food: string;
let travel: string;

/** Monthly cycles from the 25th, cycles from 25 Mar; 25 Oct – 24 Nov is current (day 23 of 31). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-04-01");
  coverCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  return data;
}

const spend = (
  amountPaise: number,
  date: string,
  categoryId = food,
  paymentMethod: "upi" | "cash" | "card" | "bank" = "upi",
) => addExpense({ amountPaise, date, categoryId, paymentMethod });

describe("getCycleInsights", () => {
  it("handles an empty current cycle", async () => {
    await setup();
    const insights = getCycleInsights(undefined, TODAY)!;
    expect(insights.cycle.startDate).toBe("2026-10-25");
    expect(insights.previous?.startDate).toBe("2026-09-25");
    expect(insights.summary.spentPaise).toBe(0);
    expect(insights.summary.leftPaise).toBeNull();
    expect(insights.categories).toEqual([]);
    expect(insights.payments).toEqual([]);
    expect(insights.topExpenses).toEqual([]);
    expect(insights.expenseCount).toBe(0);
    expect(insights.daily.days).toHaveLength(31);
    expect(insights.trend).toHaveLength(6);
    expect(insights.trend.at(-1)?.cycle.startDate).toBe("2026-10-25");
  });

  it("summarises the current cycle against the whole of the last one", async () => {
    await setup();
    addIncome({ amountPaise: 4_500_000, date: "2026-09-25" });
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(1_000_000, "2026-09-26");
    spend(500_000, "2026-10-20"); // after day 23 of last cycle: still compared
    spend(800_000, "2026-10-26", food, "bank");
    spend(300_000, "2026-11-15", travel, "card");
    spend(100_000, "2026-11-16", travel, "upi");

    const insights = getCycleInsights(undefined, TODAY)!;
    const { summary } = insights;
    expect(summary.spentPaise).toBe(1_200_000);
    expect(summary.deltas?.income.changePaise).toBe(100_000);
    // ₹12,000 so far against ₹15,000 for all of last cycle.
    expect(summary.deltas?.spent.ratio).toBeCloseTo(-0.2);
    expect(summary.projection).toEqual({
      kind: "ready",
      projectedPaise: Math.round((1_200_000 * 31) / 23),
    });

    expect(
      insights.categories.map((c) => [c.category.id, c.amountPaise]),
    ).toEqual([
      [food, 800_000],
      [travel, 400_000],
    ]);
    expect(insights.payments.map((p) => p.method)).toEqual([
      "bank",
      "card",
      "upi",
    ]);
    expect(insights.topExpenses.map((e) => e.amountPaise)).toEqual([
      800_000, 300_000, 100_000,
    ]);
    expect(insights.daily.days[22]).toMatchObject({
      date: TODAY,
      amountPaise: 100_000,
      isToday: true,
    });

    const sepOct = insights.trend.at(-2)!;
    expect(sepOct.spentPaise).toBe(1_500_000);
    expect(sepOct.incomePaise).toBe(4_500_000);
    expect(insights.trend.at(-1)?.projectedPaise).toBe(
      Math.round((1_200_000 * 31) / 23),
    );
  });

  it("ends the trend with a picked finished cycle", async () => {
    await setup();
    spend(250_000, "2026-08-30");
    const augSep = getCycleForDate("2026-09-01")!;

    const insights = getCycleInsights(augSep.id, TODAY)!;
    expect(insights.cycle.id).toBe(augSep.id);
    expect(insights.summary.status).toBe("finished");
    expect(insights.summary.projection).toEqual({ kind: "finished" });
    expect(insights.trend.map((p) => p.cycle.startDate)).toEqual([
      "2026-03-25",
      "2026-04-25",
      "2026-05-25",
      "2026-06-25",
      "2026-07-25",
      "2026-08-25",
    ]);
    expect(insights.trend.at(-1)?.spentPaise).toBe(250_000);
  });

  it("has no previous cycle and a short trend for the first cycle", async () => {
    await setup();
    const first = getCycleForDate("2026-04-01")!;
    const insights = getCycleInsights(first.id, TODAY)!;
    expect(insights.previous).toBeNull();
    expect(insights.summary.deltas).toBeNull();
    expect(insights.trend).toHaveLength(1);
  });
});

describe("useCycleInsights", () => {
  it("updates when an expense is added or deleted", async () => {
    await setup();
    const { result } = await renderHook(() =>
      useCycleInsights(undefined, TODAY),
    );
    expect(result.current?.expenseCount).toBe(0);

    let id = "";
    await act(() => {
      id = spend(42_000, "2026-11-10");
    });
    expect(result.current?.summary.spentPaise).toBe(42_000);

    await act(() => {
      deleteExpense(id);
    });
    expect(result.current?.expenseCount).toBe(0);
  });
});
