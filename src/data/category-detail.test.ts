import { act, renderHook } from "@testing-library/react-native";

import { deleteCategory, listCategories } from "./categories";
import { getCategoryDetail, useCategoryDetail } from "./category-detail";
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

const spend = (amountPaise: number, date: string, categoryId = food) =>
  addExpense({ amountPaise, date, categoryId, paymentMethod: "upi" });

describe("getCategoryDetail", () => {
  it("sums the category in the current cycle, with its shares and expenses newest first", async () => {
    await setup();
    spend(30_000, "2026-11-02");
    spend(10_000, "2026-10-25");
    spend(60_000, "2026-11-10", travel);
    spend(99_900, "2026-10-24"); // previous cycle
    addIncome({ amountPaise: 400_000, date: "2026-10-25" });

    const detail = getCategoryDetail(food, null, TODAY)!;
    expect(detail.cycle.startDate).toBe("2026-10-25");
    expect(detail.status).toBe("running");
    expect(detail.category.id).toBe(food);
    expect(detail.amountPaise).toBe(40_000);
    expect(detail.shareOfSpending).toBe(0.4);
    expect(detail.shareOfIncome).toBe(0.1);
    expect(detail.expenses.map((e) => e.date)).toEqual([
      "2026-11-02",
      "2026-10-25",
    ]);
  });

  it("has no shares without spending or income", async () => {
    await setup();
    const detail = getCategoryDetail(food, null, TODAY)!;
    expect(detail.amountPaise).toBe(0);
    expect(detail.shareOfSpending).toBeNull();
    expect(detail.shareOfIncome).toBeNull();
    expect(detail.expenses).toEqual([]);
  });

  it("compares a running cycle with the whole previous cycle", async () => {
    await setup();
    spend(20_000, "2026-11-01");
    spend(10_000, "2026-09-30"); // day 6 of the previous cycle
    spend(50_000, "2026-10-20"); // day 26: later than today's day 23, still counted

    const { delta } = getCategoryDetail(food, null, TODAY)!;
    expect(delta?.changePaise).toBe(-40_000);
    expect(delta?.ratio).toBeCloseTo(-40_000 / 60_000);
  });

  it("compares a finished cycle with the whole previous cycle", async () => {
    await setup();
    spend(10_000, "2026-09-30");
    spend(50_000, "2026-10-20");
    spend(40_000, "2026-08-30");
    const september = getCycleForDate("2026-09-30")!;

    const detail = getCategoryDetail(food, september.id, TODAY)!;
    expect(detail.status).toBe("finished");
    expect(detail.previous?.startDate).toBe("2026-08-25");
    expect(detail.amountPaise).toBe(60_000);
    expect(detail.delta).toEqual({ changePaise: 20_000, ratio: 0.5 });
  });

  it("has no delta for the first cycle", async () => {
    await setup();
    const first = getCycleForDate("2026-04-01")!;
    expect(getCategoryDetail(food, first.id, TODAY)!.delta).toBeNull();
  });

  it("trends up to six cycles ending with the picked one, oldest first", async () => {
    await setup();
    spend(10_000, "2026-06-01");
    spend(20_000, "2026-09-01");
    spend(30_000, "2026-11-01");
    spend(5_000, "2026-09-02", travel);

    const current = getCategoryDetail(food, null, TODAY)!;
    expect(
      current.trend.map((p) => [p.cycle.startDate, p.amountPaise]),
    ).toEqual([
      ["2026-05-25", 10_000],
      ["2026-06-25", 0],
      ["2026-07-25", 0],
      ["2026-08-25", 20_000],
      ["2026-09-25", 0],
      ["2026-10-25", 30_000],
    ]);

    const august = getCycleForDate("2026-09-01")!;
    const past = getCategoryDetail(food, august.id, TODAY)!;
    expect(past.trend.at(-1)!.cycle.id).toBe(august.id);
    expect(past.trend[0].cycle.startDate).toBe("2026-03-25");
  });

  it("still opens a deleted category, and is null for an unknown one", async () => {
    await setup();
    spend(10_000, "2026-11-01", travel);
    deleteCategory(travel);

    expect(getCategoryDetail(travel, null, TODAY)!.amountPaise).toBe(10_000);
    expect(getCategoryDetail("missing", null, TODAY)).toBeNull();
  });
});

describe("useCategoryDetail", () => {
  it("updates when expenses change", async () => {
    await setup();
    const { result } = await renderHook(() =>
      useCategoryDetail(food, null, TODAY),
    );
    expect(result.current!.amountPaise).toBe(0);

    let id = "";
    await act(async () => {
      id = spend(25_000, "2026-11-03");
    });
    expect(result.current!.amountPaise).toBe(25_000);

    await act(async () => {
      deleteExpense(id);
    });
    expect(result.current!.amountPaise).toBe(0);
  });
});
