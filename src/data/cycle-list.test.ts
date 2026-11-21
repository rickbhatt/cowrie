import { act, renderHook } from "@testing-library/react-native";

import { listCategories } from "./categories";
import {
  getCycleHistory,
  getCycleList,
  useCycleHistory,
  useCycleList,
} from "./cycle-list";
import { ensureCycles } from "./cycles";
import { addExpense, deleteExpense } from "./expenses";
import { addIncome } from "./incomes";
import { setupData } from "./test-utils";

const TODAY = "2026-11-16";

let food: string;

/** Monthly cycles from the 25th: 25 Aug – 24 Sep, 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-09-01");
  ensureCycles(TODAY);
  [food] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string) =>
  addExpense({ amountPaise, date, categoryId: food, paymentMethod: "upi" });

describe("getCycleList", () => {
  it("lists started cycles newest first with their totals", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(1_840_000, "2026-11-15");
    addIncome({ amountPaise: 4_800_000, date: "2026-09-25" });
    spend(3_072_000, "2026-10-24"); // last day of 25 Sep – 24 Oct
    spend(500_000, "2026-08-25"); // no income that cycle

    const list = getCycleList(TODAY);
    expect(
      list.map((item) => [
        item.cycle.startDate,
        item.cycle.endDate,
        item.status,
        item.isCurrent,
      ]),
    ).toEqual([
      ["2026-10-25", "2026-11-24", "running", true],
      ["2026-09-25", "2026-10-24", "finished", false],
      ["2026-08-25", "2026-09-24", "finished", false],
    ]);
    expect(
      list.map((item) => [
        item.incomePaise,
        item.spentPaise,
        item.spentOfIncome,
      ]),
    ).toEqual([
      [4_600_000, 1_840_000, 0.4],
      [4_800_000, 3_072_000, 0.64],
      [0, 500_000, null],
    ]);
  });

  it("takes the newest `limit` cycles", async () => {
    await setup();
    expect(getCycleList(TODAY, 2).map((i) => i.cycle.startDate)).toEqual([
      "2026-10-25",
      "2026-09-25",
    ]);
  });

  it("leaves out cycles that haven't started", async () => {
    await setup();
    // Today was later before the clock went back: 25 Nov – 24 Dec exists already.
    ensureCycles("2026-11-30");
    expect(getCycleList(TODAY)[0]!.cycle.startDate).toBe("2026-10-25");
  });

  it("ignores deleted entries", async () => {
    await setup();
    deleteExpense(spend(100_000, "2026-11-01"));
    expect(getCycleList(TODAY)[0]!.spentPaise).toBe(0);
  });
});

describe("useCycleList", () => {
  it("refreshes when an expense is added", async () => {
    await setup();
    const { result } = await renderHook(() => useCycleList(TODAY, 6));
    expect(result.current[0]!.spentPaise).toBe(0);

    await act(async () => {
      spend(250_000, "2026-11-10");
    });
    expect(result.current[0]!.spentPaise).toBe(250_000);
  });
});

describe("getCycleHistory", () => {
  it("lists every started cycle and totals the finished ones with income", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" }); // running: not counted
    spend(1_840_000, "2026-11-15");
    addIncome({ amountPaise: 4_800_000, date: "2026-09-25" });
    spend(3_072_000, "2026-10-24");
    spend(500_000, "2026-08-25"); // no income that cycle: not counted

    const history = getCycleHistory(TODAY);
    expect(history.cycles.map((item) => item.cycle.startDate)).toEqual([
      "2026-10-25",
      "2026-09-25",
      "2026-08-25",
    ]);
    expect(history.totals).toEqual({
      cycleCount: 1,
      savedPaise: 1_728_000,
      incomePaise: 4_800_000,
      savingsRate: 0.36,
    });
  });

  it("has no totals when no finished cycle has income", async () => {
    await setup();
    spend(500_000, "2026-09-01");
    expect(getCycleHistory(TODAY).totals).toEqual({
      cycleCount: 0,
      savedPaise: 0,
      incomePaise: 0,
      savingsRate: null,
    });
  });
});

describe("useCycleHistory", () => {
  it("refreshes when income is added", async () => {
    await setup();
    const { result } = await renderHook(() => useCycleHistory(TODAY));
    expect(result.current.totals.cycleCount).toBe(0);

    await act(async () => {
      addIncome({ amountPaise: 1_000_000, date: "2026-10-01" });
    });
    expect(result.current.totals.cycleCount).toBe(1);
    expect(result.current.totals.savedPaise).toBe(1_000_000);
  });
});
