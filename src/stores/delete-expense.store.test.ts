import {
  requestDeleteExpense,
  useDeleteExpenseStore,
} from "./delete-expense.store";
import {
  openAddExpense,
  openEditExpense,
  useEntrySheetStore,
} from "./entry-sheet.store";

const expense = {
  id: "e1",
  amountPaise: 42_000,
  date: "2026-11-15",
  note: "Swiggy order",
  paymentMethod: "upi",
  categoryId: "food",
  category: { name: "Food & Dining" },
};

describe("useDeleteExpenseStore", () => {
  it("holds the expense waiting for confirmation until dismissed", () => {
    requestDeleteExpense(expense);
    expect(useDeleteExpenseStore.getState().expense).toBe(expense);
    useDeleteExpenseStore.getState().dismiss();
    expect(useDeleteExpenseStore.getState().expense).toBeNull();
  });

  it("keeps the onDeleted callback with the request and drops it on dismiss", () => {
    const onDeleted = jest.fn();
    requestDeleteExpense(expense, onDeleted);
    expect(useDeleteExpenseStore.getState().onDeleted).toBe(onDeleted);
    useDeleteExpenseStore.getState().dismiss();
    expect(useDeleteExpenseStore.getState().onDeleted).toBeNull();
    requestDeleteExpense(expense);
    expect(useDeleteExpenseStore.getState().onDeleted).toBeNull();
  });
});

describe("openEditExpense", () => {
  it("opens the expense sheet on that expense; adding clears it", () => {
    openEditExpense("e1");
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "expense",
      editExpenseId: "e1",
    });
    openAddExpense();
    expect(useEntrySheetStore.getState().editExpenseId).toBeNull();
    openEditExpense("e1");
    useEntrySheetStore.getState().hide();
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: null,
      editExpenseId: null,
    });
  });
});
