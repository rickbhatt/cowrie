/* Adding entries to, and moving them between, ledgers other than the active one. */
import {
  addCategory,
  addExpense,
  addIncome,
  createLedger,
  deleteLedger,
  getActiveLedger,
  getEarliestEntryDate,
  getExpense,
  getIncome,
  listCategories,
  listExpenses,
  listIncomes,
  listLedgers,
  updateExpense,
  updateIncome,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import type { LedgerInput } from "@/types";

const TODAY = "2026-11-16";

function makeLedger(input: Partial<LedgerInput> = {}): string {
  return createLedger(
    {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      startDate: "2026-11-10",
      endDate: "2026-11-20",
      budgetPaise: null,
      ...input,
    },
    TODAY,
  );
}

const food = (ledgerId?: string) =>
  listCategories({ ledgerId }).find((c) => c.name === "Food & Dining")!.id;

const expense = (ledgerId?: string, categoryId = food(ledgerId)) => ({
  ledgerId,
  amountPaise: 5000,
  date: TODAY,
  categoryId,
  paymentMethod: "upi" as const,
});

beforeEach(async () => {
  await setupData();
  coverCycles(TODAY);
});

describe("expenses in a picked ledger", () => {
  it("adds to it, leaving the active ledger alone", () => {
    const trip = makeLedger();
    const id = addExpense(expense(trip));
    expect(getExpense(id)?.ledgerId).toBe(trip);
    expect(listExpenses()).toHaveLength(0);
  });

  it("needs a category of that ledger", () => {
    const trip = makeLedger();
    expect(() => addExpense(expense(trip, food()))).toThrow("Category");
  });

  it("refuses a ledger that is gone", () => {
    const trip = makeLedger();
    const input = expense(trip);
    deleteLedger(trip);
    expect(() => addExpense(input)).toThrow("Ledger");
  });

  it("moves an expense with a category of the new ledger", () => {
    const trip = makeLedger();
    const id = addExpense(expense());
    expect(() => updateExpense(id, { ledgerId: trip })).toThrow("Category");
    expect(getExpense(id)?.ledgerId).toBe(getActiveLedger().id);

    updateExpense(id, { ledgerId: trip, categoryId: food(trip) });
    expect(getExpense(id)).toMatchObject({
      ledgerId: trip,
      categoryId: food(trip),
      amountPaise: 5000,
    });
  });

  it("adds a category to it", () => {
    const trip = makeLedger();
    addCategory({
      name: "Scooter",
      icon: "car",
      color: "blue",
      ledgerId: trip,
    });
    const names = (ledgerId?: string) =>
      listCategories({ ledgerId }).map((c) => c.name);
    expect(names(trip)).toContain("Scooter");
    expect(names()).not.toContain("Scooter");
  });
});

describe("income in a picked ledger", () => {
  it("goes only to a ledger that tracks income", () => {
    const off = makeLedger();
    const on = makeLedger({ name: "Flat", tracksIncome: true });
    const income = { amountPaise: 9000, date: TODAY };
    expect(() => addIncome({ ...income, ledgerId: off })).toThrow("income");

    const id = addIncome({ ...income, ledgerId: on });
    expect(getIncome(id)?.ledgerId).toBe(on);
    expect(listIncomes()).toHaveLength(0);

    expect(() => updateIncome(id, { ledgerId: off })).toThrow("income");
    updateIncome(id, { ledgerId: getActiveLedger().id });
    expect(listIncomes()).toHaveLength(1);
  });
});

describe("which ledgers take entries today", () => {
  it("leaves out ended ones and ones that haven't started", () => {
    makeLedger({ name: "Running" });
    makeLedger({ name: "Open", endDate: null });
    makeLedger({ name: "Last day", endDate: TODAY });
    makeLedger({ name: "Ended", endDate: "2026-11-15" });
    makeLedger({ name: "Later", startDate: "2026-11-17" });
    const open = listLedgers(TODAY).filter((l) => l.takesEntries);
    expect(open.map((l) => l.ledger.name)).toEqual([
      "Personal",
      "Running",
      "Open",
      "Last day",
    ]);
  });

  it("knows a ledger's first date", () => {
    expect(getEarliestEntryDate(makeLedger())).toBe("2026-11-10");
  });
});
