import { listCategories } from "./categories";
import { ensureCycles } from "./cycles";
import { addExpense, deleteExpense, listExpenses } from "./expenses";
import { addSampleExpenses, removeSampleExpenses } from "./sample-data";
import { countRows, setupData } from "./test-utils";

const TODAY = "2026-11-16";

async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-10-01");
  ensureCycles(TODAY);
  return data;
}

describe("sample expenses", () => {
  it("adds expenses up to today, never before the first cycle", async () => {
    await setup();
    const added = addSampleExpenses(TODAY);
    const expenses = listExpenses();
    expect(added).toBeGreaterThan(40);
    expect(expenses).toHaveLength(added);
    expect(expenses[0].date).toBe(TODAY);
    expect(expenses.at(-1)!.date >= "2026-09-25").toBe(true);
    expect(expenses.every((e) => e.amountPaise > 0)).toBe(true);
  });

  it("stops at the start of the only cycle", async () => {
    const data = await setupData();
    data.raw.exec("UPDATE ledgers SET cycle_start_day = 1");
    ensureCycles(TODAY);
    addSampleExpenses(TODAY);
    expect(listExpenses().at(-1)!.date).toBe("2026-11-01");
  });

  it("removes only the samples, deleted ones too", async () => {
    const data = await setup();
    const real = addExpense({
      amountPaise: 4_200,
      date: TODAY,
      categoryId: listCategories()[0].id,
      paymentMethod: "upi",
      note: "Mine",
    });
    const added = addSampleExpenses(TODAY) + addSampleExpenses(TODAY);
    const sample = listExpenses().find((e) => e.id !== real)!;
    deleteExpense(sample.id);

    expect(removeSampleExpenses()).toBe(added);
    expect(listExpenses().map((e) => e.id)).toEqual([real]);
    expect(countRows(data.raw, "expenses")).toBe(1);
    expect(removeSampleExpenses()).toBe(0);
  });
});
