import {
  requestDeleteIncome,
  useDeleteIncomeStore,
} from "./delete-income.store";
import {
  openAddIncome,
  openEditExpense,
  openEditIncome,
  useEntrySheetStore,
} from "./entry-sheet.store";

const income = {
  id: "i1",
  amountPaise: 4_000_000,
  date: "2026-10-25",
  note: "Salary",
};

describe("useDeleteIncomeStore", () => {
  it("holds the income and its onDeleted until dismissed", () => {
    const onDeleted = jest.fn();
    requestDeleteIncome(income, onDeleted);
    expect(useDeleteIncomeStore.getState()).toMatchObject({
      income,
      onDeleted,
    });
    useDeleteIncomeStore.getState().dismiss();
    expect(useDeleteIncomeStore.getState()).toMatchObject({
      income: null,
      onDeleted: null,
    });
  });
});

describe("openEditIncome", () => {
  it("opens the income sheet on that income; adding or editing an expense clears it", () => {
    openEditIncome("i1");
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      editIncomeId: "i1",
      editExpenseId: null,
      prefill: null,
    });
    openAddIncome({ amountPaise: 100, date: "2026-10-25" });
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      editIncomeId: null,
      prefill: { amountPaise: 100, date: "2026-10-25" },
    });
    openEditIncome("i1");
    openEditExpense("e1");
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "expense",
      editIncomeId: null,
      editExpenseId: "e1",
    });
    useEntrySheetStore.getState().hide();
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: null,
      prefill: null,
      editExpenseId: null,
      editIncomeId: null,
    });
  });
});
