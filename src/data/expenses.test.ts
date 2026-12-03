import type { ExpenseInput } from "@/types";

import { deleteCategory, listCategories, updateCategory } from "./categories";
import { subscribe } from "./changes";
import {
  addExpense,
  deleteExpense,
  deleteExpenses,
  getExpense,
  listExpenses,
  moveCategoryExpenses,
  restoreExpense,
  sumExpenses,
  updateExpense,
} from "./expenses";
import { NotFoundError } from "./errors";
import { countRows, setupData } from "./test-utils";

let categoryId: string;
let otherCategoryId: string;

async function setup() {
  const data = await setupData();
  [categoryId, otherCategoryId] = listCategories().map((c) => c.id);
  return data;
}

const expense = (overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
  amountPaise: 45_000,
  date: "2026-11-02",
  categoryId,
  paymentMethod: "upi",
  ...overrides,
});

describe("expenses repository", () => {
  it("adds an expense to the active ledger, written by the local user", async () => {
    const { ledgerId, userId } = await setup();
    const id = addExpense(expense({ note: "  Lunch  " }));

    expect(getExpense(id)).toMatchObject({
      id,
      ledgerId,
      createdBy: userId,
      amountPaise: 45_000,
      date: "2026-11-02",
      paymentMethod: "upi",
      note: "Lunch",
      deletedAt: null,
      category: { id: categoryId, name: "Food & Dining", icon: "cutlery" },
    });
  });

  it("stores a blank note as null", async () => {
    await setup();
    expect(getExpense(addExpense(expense({ note: "   " })))?.note).toBeNull();
  });

  it("lists newest first, by date then by when added", async () => {
    await setup();
    const older = addExpense(expense({ date: "2026-11-01" }));
    const first = addExpense(expense({ date: "2026-11-05" }));
    // Same date, added later: shows above.
    jest.useFakeTimers({ now: Date.now() + 1000, doNotFake: ["nextTick"] });
    const second = addExpense(expense({ date: "2026-11-05" }));
    jest.useRealTimers();

    expect(listExpenses().map((e) => e.id)).toEqual([second, first, older]);
  });

  it("filters by date range (inclusive) and category", async () => {
    await setup();
    addExpense(expense({ date: "2026-10-24" }));
    const a = addExpense(expense({ date: "2026-10-25" }));
    const b = addExpense(
      expense({ date: "2026-11-24", categoryId: otherCategoryId }),
    );
    addExpense(expense({ date: "2026-11-25" }));

    const range = { from: "2026-10-25", to: "2026-11-24" };
    expect(
      listExpenses(range)
        .map((e) => e.id)
        .sort(),
    ).toEqual([a, b].sort());
    expect(
      listExpenses({ ...range, categoryId: otherCategoryId }).map((e) => e.id),
    ).toEqual([b]);
  });

  it("sums a range in paise, 0 when empty", async () => {
    await setup();
    expect(sumExpenses()).toBe(0);
    addExpense(expense({ amountPaise: 100_050, date: "2026-11-01" }));
    addExpense(expense({ amountPaise: 20_000, date: "2026-11-30" }));
    expect(sumExpenses()).toBe(120_050);
    expect(sumExpenses({ to: "2026-11-15" })).toBe(100_050);
  });

  it("updates fields, and a new date moves it to that date's range", async () => {
    await setup();
    const id = addExpense(expense());
    updateExpense(id, {
      amountPaise: 99_900,
      date: "2026-12-01",
      categoryId: otherCategoryId,
      paymentMethod: "card",
      note: "Fixed",
    });

    expect(getExpense(id)).toMatchObject({
      amountPaise: 99_900,
      date: "2026-12-01",
      categoryId: otherCategoryId,
      paymentMethod: "card",
      note: "Fixed",
    });
    expect(listExpenses({ to: "2026-11-30" })).toHaveLength(0);
    expect(listExpenses({ from: "2026-12-01" })).toHaveLength(1);
  });

  it("leaves the note alone unless it's passed; null clears it", async () => {
    await setup();
    const id = addExpense(expense({ note: "Keep" }));
    updateExpense(id, { amountPaise: 1 });
    expect(getExpense(id)?.note).toBe("Keep");
    updateExpense(id, { note: null });
    expect(getExpense(id)?.note).toBeNull();
  });

  it("moves updated_at on update", async () => {
    await setup();
    const id = addExpense(expense());
    const before = getExpense(id)!.updatedAt.getTime();
    jest.useFakeTimers({ now: before + 5000, doNotFake: ["nextTick"] });
    updateExpense(id, { amountPaise: 1 });
    jest.useRealTimers();
    expect(getExpense(id)!.updatedAt.getTime()).toBe(before + 5000);
  });

  it("soft-deletes: gone from lists and totals, still in the table", async () => {
    const { raw } = await setup();
    const id = addExpense(expense());
    deleteExpense(id);

    expect(listExpenses()).toEqual([]);
    expect(sumExpenses()).toBe(0);
    expect(countRows(raw, "expenses")).toBe(1);
    expect(getExpense(id)?.deletedAt).toBeInstanceOf(Date);
    expect(listExpenses({ includeDeleted: true }).map((e) => e.id)).toEqual([
      id,
    ]);
  });

  it("deletes several expenses in one go", async () => {
    await setup();
    const a = addExpense(expense());
    const b = addExpense(expense({ amountPaise: 10_000 }));
    const kept = addExpense(expense({ amountPaise: 5_000 }));

    deleteExpenses([a, b]);

    expect(listExpenses().map((e) => e.id)).toEqual([kept]);
    expect(sumExpenses()).toBe(5_000);
    expect(getExpense(a)?.deletedAt).toBeInstanceOf(Date);
    expect(getExpense(b)?.deletedAt).toBeInstanceOf(Date);
  });

  it("deletes none of them if one can't be deleted", async () => {
    await setup();
    const a = addExpense(expense());
    const gone = addExpense(expense());
    deleteExpense(gone);

    expect(() => deleteExpenses([a, gone])).toThrow(NotFoundError);
    expect(() => deleteExpenses([a, "nope"])).toThrow(NotFoundError);
    expect(getExpense(a)?.deletedAt).toBeNull();
  });

  it("does nothing for an empty list", async () => {
    await setup();
    const a = addExpense(expense());
    deleteExpenses([]);
    expect(listExpenses().map((e) => e.id)).toEqual([a]);
  });

  it("restores a deleted expense (Undo)", async () => {
    await setup();
    const id = addExpense(expense());
    deleteExpense(id);
    restoreExpense(id);
    expect(listExpenses().map((e) => e.id)).toEqual([id]);
    expect(getExpense(id)?.deletedAt).toBeNull();
  });

  it("throws NotFoundError for unknown, already deleted or not deleted rows", async () => {
    await setup();
    const id = addExpense(expense());
    expect(() => updateExpense("nope", { amountPaise: 1 })).toThrow(
      NotFoundError,
    );
    expect(() => restoreExpense(id)).toThrow(NotFoundError);
    deleteExpense(id);
    expect(() => deleteExpense(id)).toThrow(NotFoundError);
  });

  it("rejects invalid input without writing", async () => {
    const { raw } = await setup();
    expect(() => addExpense(expense({ amountPaise: 0 }))).toThrow(RangeError);
    expect(() => addExpense(expense({ amountPaise: 10.5 }))).toThrow(
      RangeError,
    );
    expect(() => addExpense(expense({ date: "2026-02-30" }))).toThrow(
      RangeError,
    );
    expect(() =>
      addExpense(expense({ paymentMethod: "cheque" as never })),
    ).toThrow(RangeError);
    expect(() => addExpense(expense({ categoryId: "nope" }))).toThrow(
      NotFoundError,
    );
    expect(countRows(raw, "expenses")).toBe(0);
  });

  it("won't use a deleted category, but allows a hidden one", async () => {
    await setup();
    updateCategory(categoryId, { isHidden: true });
    expect(() => addExpense(expense())).not.toThrow();
    deleteCategory(otherCategoryId);
    expect(() => addExpense(expense({ categoryId: otherCategoryId }))).toThrow(
      NotFoundError,
    );
  });

  it("keeps the category on past expenses after it's deleted", async () => {
    await setup();
    const id = addExpense(expense());
    deleteCategory(categoryId);
    expect(getExpense(id)?.category).toMatchObject({
      name: "Food & Dining",
      deletedAt: expect.any(Date),
    });
    expect(listExpenses()).toHaveLength(1);
  });

  it("moves every live expense of a category to another", async () => {
    await setup();
    const a = addExpense(expense());
    const b = addExpense(expense({ amountPaise: 10_000 }));
    const gone = addExpense(expense());
    deleteExpense(gone);
    const elsewhere = addExpense(expense({ categoryId: otherCategoryId }));

    expect(moveCategoryExpenses(categoryId, otherCategoryId)).toBe(2);

    for (const id of [a, b, elsewhere]) {
      expect(getExpense(id)?.categoryId).toBe(otherCategoryId);
    }
    // A deleted expense keeps its category.
    expect(getExpense(gone)?.categoryId).toBe(categoryId);
    expect(listExpenses({ categoryId })).toEqual([]);
  });

  it("moves a deleted category's expenses, into a hidden one too", async () => {
    await setup();
    const id = addExpense(expense());
    deleteCategory(categoryId);
    updateCategory(otherCategoryId, { isHidden: true });

    expect(moveCategoryExpenses(categoryId, otherCategoryId)).toBe(1);
    expect(getExpense(id)?.categoryId).toBe(otherCategoryId);
  });

  it("won't move expenses into a deleted or unknown category", async () => {
    await setup();
    const id = addExpense(expense());
    deleteCategory(otherCategoryId);

    expect(() => moveCategoryExpenses(categoryId, otherCategoryId)).toThrow(
      NotFoundError,
    );
    expect(() => moveCategoryExpenses(categoryId, "nope")).toThrow(
      NotFoundError,
    );
    expect(getExpense(id)?.categoryId).toBe(categoryId);
  });

  it("moves nothing onto the same category or from an empty one", async () => {
    await setup();
    addExpense(expense());
    expect(moveCategoryExpenses(categoryId, categoryId)).toBe(0);
    expect(moveCategoryExpenses(otherCategoryId, categoryId)).toBe(0);
  });

  it("notifies expense listeners after each write, not after a failed one", async () => {
    await setup();
    const onChange = jest.fn();
    const unsubscribe = subscribe(["expenses"], onChange);
    const id = addExpense(expense());
    updateExpense(id, { amountPaise: 1 });
    deleteExpense(id);
    restoreExpense(id);
    expect(onChange).toHaveBeenCalledTimes(4);

    expect(() => addExpense(expense({ categoryId: "nope" }))).toThrow();
    expect(onChange).toHaveBeenCalledTimes(4);
    unsubscribe();
  });
});
