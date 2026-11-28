import type { IncomeInput } from "@/types";

import { subscribe } from "./changes";
import { NotFoundError } from "./errors";
import {
  addIncome,
  deleteIncome,
  getIncome,
  listIncomes,
  restoreIncome,
  sumIncomes,
  updateIncome,
} from "./incomes";
import { countRows, setupData } from "./test-utils";

const income = (overrides: Partial<IncomeInput> = {}): IncomeInput => ({
  amountPaise: 4_000_000,
  date: "2026-10-25",
  ...overrides,
});

describe("incomes repository", () => {
  it("adds an income to the active ledger, written by the local user", async () => {
    const { ledgerId, userId } = await setupData();
    const id = addIncome(income({ note: " Salary " }));
    expect(getIncome(id)).toMatchObject({
      id,
      ledgerId,
      createdBy: userId,
      amountPaise: 4_000_000,
      date: "2026-10-25",
      note: "Salary",
      deletedAt: null,
    });
  });

  it("lists newest first and filters by date range (inclusive)", async () => {
    await setupData();
    const a = addIncome(income({ date: "2026-10-25" }));
    const b = addIncome(income({ date: "2026-11-10" }));
    addIncome(income({ date: "2026-11-25" }));

    expect(
      listIncomes({ from: "2026-10-25", to: "2026-11-24" }).map((i) => i.id),
    ).toEqual([b, a]);
  });

  it("sums a cycle's income from every entry in it, 0 when none", async () => {
    await setupData();
    const range = { from: "2026-10-25", to: "2026-11-24" };
    expect(sumIncomes(range)).toBe(0);
    addIncome(income({ amountPaise: 4_000_000 }));
    addIncome(income({ amountPaise: 1_250_050, date: "2026-11-24" }));
    addIncome(income({ amountPaise: 999, date: "2026-11-25" }));
    expect(sumIncomes(range)).toBe(5_250_050);
  });

  it("updates fields; a new date moves it out of the old range", async () => {
    await setupData();
    const id = addIncome(income({ note: "Salary" }));
    updateIncome(id, { amountPaise: 10_000, date: "2026-11-30" });
    expect(getIncome(id)).toMatchObject({
      amountPaise: 10_000,
      date: "2026-11-30",
      note: "Salary",
    });
    expect(sumIncomes({ to: "2026-11-24" })).toBe(0);
    updateIncome(id, { note: "" });
    expect(getIncome(id)?.note).toBeNull();
  });

  it("soft-deletes and restores", async () => {
    const { raw } = await setupData();
    const id = addIncome(income());
    deleteIncome(id);
    expect(listIncomes()).toEqual([]);
    expect(sumIncomes()).toBe(0);
    expect(countRows(raw, "incomes")).toBe(1);
    expect(listIncomes({ includeDeleted: true })).toHaveLength(1);

    restoreIncome(id);
    expect(listIncomes().map((i) => i.id)).toEqual([id]);
  });

  it("throws NotFoundError for missing rows and rejects bad input", async () => {
    const { raw } = await setupData();
    expect(() => updateIncome("nope", { amountPaise: 1 })).toThrow(
      NotFoundError,
    );
    expect(() => deleteIncome("nope")).toThrow(NotFoundError);
    expect(() => restoreIncome("nope")).toThrow(NotFoundError);
    expect(() => addIncome(income({ amountPaise: -5 }))).toThrow(RangeError);
    expect(() => addIncome(income({ date: "25-10-2026" }))).toThrow(RangeError);
    expect(countRows(raw, "incomes")).toBe(0);
  });

  it("notifies income listeners only", async () => {
    await setupData();
    const incomes = jest.fn();
    const expenses = jest.fn();
    const offIncomes = subscribe(["incomes"], incomes);
    const offExpenses = subscribe(["expenses"], expenses);
    addIncome(income());
    expect(incomes).toHaveBeenCalledTimes(1);
    expect(expenses).not.toHaveBeenCalled();
    offIncomes();
    offExpenses();
  });
});
