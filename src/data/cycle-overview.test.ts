import { act, renderHook } from "@testing-library/react-native";

import { listCategories } from "./categories";
import { getCycleOverview, useCycleOverview } from "./cycle-overview";
import {
  ensureCycles,
  getCycleForDate,
  listCycles,
  setCycleBudget,
} from "./cycles";
import { addExpense, deleteExpense } from "./expenses";
import { addIncome } from "./incomes";
import { setupData } from "./test-utils";

const TODAY = "2026-11-16";

let food: string;
let travel: string;

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-10-01");
  ensureCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string, categoryId = food) =>
  addExpense({ amountPaise, date, categoryId, paymentMethod: "upi" });

describe("getCycleOverview", () => {
  it("summarises the current cycle when no id is given", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(800_000, "2026-10-26");
    spend(1_040_000, "2026-11-15", travel);
    spend(999, "2026-10-20"); // previous cycle

    const overview = getCycleOverview(undefined, TODAY)!;
    expect(overview.cycle.startDate).toBe("2026-10-25");
    expect(overview.summary.incomePaise).toBe(4_600_000);
    expect(overview.summary.spentPaise).toBe(1_840_000);
    expect(overview.summary.leftPaise).toBe(2_760_000);
    expect(overview.progress.daysLeftWithToday).toBe(9);
    expect(overview.expenses.map((e) => e.amountPaise)).toEqual([
      1_040_000, 800_000,
    ]);
    expect(
      overview.categories.map((c) => [c.category.id, c.amountPaise]),
    ).toEqual([
      [travel, 1_040_000],
      [food, 800_000],
    ]);
  });

  it("reports the budget status from the cycle's budget", async () => {
    await setup();
    const current = getCycleForDate(TODAY)!;
    expect(getCycleOverview(undefined, TODAY)!.budget).toEqual({
      kind: "none",
    });

    setCycleBudget(current.id, 3_000_000);
    spend(1_840_000, "2026-11-01");
    // 18,400 over 23 of 31 days → ₹24,800.
    expect(getCycleOverview(undefined, TODAY)!.budget).toEqual({
      kind: "on-track",
      projectedPaise: Math.round((1_840_000 * 31) / 23),
    });
  });

  it("suggests the previous cycle's largest income", async () => {
    await setup();
    expect(getCycleOverview(undefined, TODAY)!.suggestedIncomePaise).toBeNull();
    addIncome({ amountPaise: 4_000_000, date: "2026-09-25" });
    addIncome({ amountPaise: 500_000, date: "2026-10-05" });
    expect(getCycleOverview(undefined, TODAY)!.suggestedIncomePaise).toBe(
      4_000_000,
    );
  });

  it("shows a picked cycle, and falls back to the current one for an unknown id", async () => {
    await setup();
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;
    spend(5000, "2026-10-01");

    const picked = getCycleOverview(previous.id, TODAY)!;
    expect(picked.cycle.id).toBe(previous.id);
    expect(picked.summary.status).toBe("finished");
    expect(picked.summary.spentPaise).toBe(5000);

    expect(getCycleOverview("missing", TODAY)!.cycle.startDate).toBe(
      "2026-10-25",
    );
  });
});

describe("useCycleOverview", () => {
  it("follows expense and income writes", async () => {
    await setup();
    const { result } = await renderHook(() =>
      useCycleOverview(undefined, TODAY),
    );
    expect(result.current?.summary.spentPaise).toBe(0);
    expect(result.current?.summary.leftPaise).toBeNull();

    let id = "";
    await act(async () => {
      id = spend(42_000, TODAY);
      addIncome({ amountPaise: 100_000, date: TODAY });
    });
    expect(result.current?.summary.spentPaise).toBe(42_000);
    expect(result.current?.summary.leftPaise).toBe(58_000);

    await act(async () => deleteExpense(id));
    expect(result.current?.expenses).toHaveLength(0);
  });
});
