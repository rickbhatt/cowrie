import { act, renderHook } from "@testing-library/react-native";

import { listCategories, updateCategory, useCategories } from "./categories";
import {
  changeCycleEnd,
  useCurrentCycle,
  useCycleRepeat,
  useCycles,
} from "./cycles";
import {
  addExpense,
  deleteExpense,
  restoreExpense,
  useExpense,
  useExpenses,
  useExpenseTotal,
} from "./expenses";
import { addIncome, useIncomeTotal } from "./incomes";
import { createLedger, setActiveLedger } from "./ledger-edits";
import { useDefaultBudget, setDefaultBudget } from "./settings";
import { coverCycles, setupData } from "./test-utils";

let categoryId: string;

async function setup() {
  const data = await setupData();
  categoryId = listCategories()[0].id;
  return data;
}

const spend = (amountPaise: number, date = "2026-11-02") =>
  addExpense({ amountPaise, date, categoryId, paymentMethod: "upi" });

describe("live hooks", () => {
  it("useCycleRepeat follows the active ledger", async () => {
    await setup();
    coverCycles("2026-11-16");
    const id = createLedger(
      {
        name: "Goa trip",
        icon: "plane",
        color: "blue",
        usesCycles: false,
        tracksIncome: false,
        tracksBudget: true,
        startDate: "2026-11-10",
        endDate: null,
        budgetPaise: null,
      },
      "2026-11-16",
    );
    const { result } = await renderHook(() => useCycleRepeat("2026-11-16"));
    expect(result.current).toBeDefined();
    await act(async () => setActiveLedger(id, "2026-11-16"));
    expect(result.current).toBeUndefined();
  });

  it("useExpenses has data on the first render and follows writes", async () => {
    await setup();
    const first = spend(100);
    const { result } = await renderHook(() => useExpenses());
    expect(result.current.map((e) => e.id)).toEqual([first]);

    let second = "";
    await act(async () => {
      second = spend(200, "2026-11-03");
    });
    expect(result.current.map((e) => e.id)).toEqual([second, first]);

    await act(async () => deleteExpense(first));
    expect(result.current.map((e) => e.id)).toEqual([second]);

    await act(async () => restoreExpense(first));
    expect(result.current).toHaveLength(2);
  });

  it("useExpenses re-reads when its range changes", async () => {
    await setup();
    spend(100, "2026-10-30");
    spend(200, "2026-11-30");
    const { result, rerender } = await renderHook(
      ({ from }: { from: string }) => useExpenses({ from }),
      { initialProps: { from: "2026-10-01" } },
    );
    expect(result.current).toHaveLength(2);
    await rerender({ from: "2026-11-01" });
    expect(result.current).toHaveLength(1);
  });

  it("expense rows pick up category edits", async () => {
    await setup();
    const id = spend(100);
    const { result } = await renderHook(() => useExpense(id));
    await act(async () => updateCategory(categoryId, { name: "Eating out" }));
    expect(result.current?.category.name).toBe("Eating out");
  });

  it("totals follow expense and income writes", async () => {
    await setup();
    const range = { from: "2026-11-01", to: "2026-11-30" };
    const { result } = await renderHook(() => ({
      spent: useExpenseTotal(range),
      income: useIncomeTotal(range),
    }));
    expect(result.current).toEqual({ spent: 0, income: 0 });

    await act(async () => {
      spend(45_050);
      addIncome({ amountPaise: 4_000_000, date: "2026-11-01" });
    });
    expect(result.current).toEqual({ spent: 45_050, income: 4_000_000 });
  });

  it("useCategories hides hidden categories when asked", async () => {
    await setup();
    const { result } = await renderHook(() =>
      useCategories({ includeHidden: false }),
    );
    const count = result.current.length;
    await act(async () => updateCategory(categoryId, { isHidden: true }));
    expect(result.current).toHaveLength(count - 1);
  });

  it("cycle hooks follow cycle changes", async () => {
    const { raw } = await setup();
    raw.exec("UPDATE ledgers SET cycle_start_day = 25");
    coverCycles("2026-11-16");
    const { result } = await renderHook(() => ({
      current: useCurrentCycle("2026-11-16"),
      all: useCycles(),
    }));
    expect(result.current.current?.startDate).toBe("2026-10-25");

    await act(async () => {
      changeCycleEnd("2026-11-15", "2026-11-16");
    });
    expect(result.current.current?.startDate).toBe("2026-11-16");
    expect(result.current.all).toHaveLength(2);
  });

  it("useDefaultBudget follows settings", async () => {
    await setup();
    const { result } = await renderHook(() => useDefaultBudget());
    expect(result.current).toBeNull();
    await act(async () => setDefaultBudget(3_000_000));
    expect(result.current).toBe(3_000_000);
  });

  it("stops listening after unmount", async () => {
    await setup();
    let renders = 0;
    const { unmount } = await renderHook(() => {
      renders += 1;
      return useExpenses();
    });
    const before = renders;
    await unmount();
    spend(100);
    expect(renders).toBe(before);
  });
});
