import { act, renderHook } from "@testing-library/react-native";

import { listCategories } from "./categories";
import { getCycleExpenses, useCycleExpenses } from "./cycle-expenses";
import { ensureCycles, listCycles } from "./cycles";
import { addExpense, deleteExpense, restoreExpense } from "./expenses";
import { setupData } from "./test-utils";

const TODAY = "2026-11-16";

let food: string;

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-10-01");
  ensureCycles(TODAY);
  [food] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string) =>
  addExpense({ amountPaise, date, categoryId: food, paymentMethod: "upi" });

describe("getCycleExpenses", () => {
  it("lists the current cycle's expenses, newest first", async () => {
    await setup();
    spend(100, "2026-10-24"); // previous cycle
    spend(200, "2026-10-25");
    spend(300, "2026-11-16");
    spend(400, "2026-11-25"); // next cycle

    const result = getCycleExpenses(null, TODAY)!;
    expect(result.cycle.startDate).toBe("2026-10-25");
    expect(result.expenses.map((e) => e.amountPaise)).toEqual([300, 200]);
    expect(result.expenses[0].category.id).toBe(food);
  });

  it("lists a picked cycle, and falls back to the current one for an unknown id", async () => {
    await setup();
    spend(100, "2026-10-24");
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;

    expect(
      getCycleExpenses(previous.id, TODAY)!.expenses.map((e) => e.amountPaise),
    ).toEqual([100]);
    expect(getCycleExpenses("missing", TODAY)!.cycle.startDate).toBe(
      "2026-10-25",
    );
  });
});

describe("useCycleExpenses", () => {
  it("drops a deleted expense and brings it back on restore", async () => {
    await setup();
    const id = spend(300, TODAY);
    spend(200, TODAY);
    const { result } = await renderHook(() => useCycleExpenses(null, TODAY));
    const amounts = () => result.current!.expenses.map((e) => e.amountPaise);
    expect(amounts()).toEqual([200, 300]);

    await act(async () => deleteExpense(id));
    expect(amounts()).toEqual([200]);

    await act(async () => restoreExpense(id));
    expect(amounts()).toEqual([200, 300]);
  });
});
