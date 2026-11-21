import { listCategories } from "./categories";
import { ensureCycles, listCycles } from "./cycles";
import { addExpense, deleteExpense, listExpenses } from "./expenses";
import { getCycleHistory } from "./cycle-list";
import { listIncomes } from "./incomes";
import {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
} from "./sample-data";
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

describe("sample history", () => {
  it("adds five cycles before the first, with mixed savings", async () => {
    await setup(); // 25 Sep – 24 Oct, 25 Oct – 24 Nov
    expect(addSampleHistory()).toBe(5);

    const history = getCycleHistory(TODAY);
    expect(
      history.cycles.map((c) => [c.cycle.startDate, c.cycle.endDate]),
    ).toEqual([
      ["2026-10-25", "2026-11-24"],
      ["2026-09-25", "2026-10-24"],
      ["2026-08-25", "2026-09-24"],
      ["2026-07-25", "2026-08-24"],
      ["2026-06-25", "2026-07-24"],
      ["2026-05-25", "2026-06-24"],
      ["2026-04-25", "2026-05-24"],
    ]);
    const sample = history.cycles.slice(2);
    expect(sample.map((c) => c.incomePaise)).toEqual([
      4_800_000, 4_550_000, 4_600_000, 4_400_000, 0,
    ]);
    // Each lands within a few rupees per expense of its target share.
    const shares = sample.slice(0, 4).map((c) => c.spentOfIncome!);
    [0.64, 0.74, 1.04, 0.65].forEach((target, i) =>
      expect(shares[i]).toBeCloseTo(target, 2),
    );
    expect(sample[4]!.spentPaise).toBeGreaterThan(2_000_000);
    expect(history.totals.cycleCount).toBe(4);
  });

  it("removes exactly the sample cycles, incomes and expenses", async () => {
    const data = await setup();
    const before = listCycles().length;
    addSampleHistory();
    addSampleHistory(); // ten cycles back

    expect(removeSampleHistory()).toBe(10);
    expect(listCycles()).toHaveLength(before);
    expect(listIncomes()).toHaveLength(0);
    expect(countRows(data.raw, "expenses")).toBe(0);
    expect(removeSampleHistory()).toBe(0);
  });
});
