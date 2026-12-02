import type { ListedExpense } from "@/types";

import {
  addedExpenseLabel,
  amountChipLabel,
  categoryChipLabel,
  deleteExpenseDescription,
  deleteExpensesDescription,
  deleteExpensesTitle,
  emptyListDescription,
  expenseCountLabel,
  expenseRowText,
  expenseSheetTitle,
  expensesDeletedLabel,
  moveAllLabel,
  movedExpensesLabel,
  moveExpenseDescription,
  moveExpenseTitle,
  paymentChipLabel,
  selectedCountLabel,
  showResultsLabel,
} from "./labels";

const expense = (overrides: Partial<ListedExpense> = {}): ListedExpense => ({
  amountPaise: 56_500,
  date: "2026-11-16",
  note: "Zomato dinner",
  paymentMethod: "upi",
  categoryId: "food",
  category: { name: "Food & Dining" },
  ...overrides,
});

describe("expenseRowText", () => {
  it("shows the note over the category and payment method", () => {
    expect(expenseRowText(expense())).toEqual({
      title: "Zomato dinner",
      subtitle: "Food & Dining · UPI",
    });
  });

  it("shows the category over the payment method without a note", () => {
    expect(
      expenseRowText(expense({ note: null, paymentMethod: "bank" })),
    ).toEqual({ title: "Food & Dining", subtitle: "Bank" });
    expect(expenseRowText(expense({ note: "" })).title).toBe("Food & Dining");
  });
});

describe("expenseCountLabel", () => {
  it("counts expenses and marks a filtered list", () => {
    expect(expenseCountLabel(41, false)).toBe("41 expenses");
    expect(expenseCountLabel(1, false)).toBe("1 expense");
    expect(expenseCountLabel(23, true)).toBe("23 expenses · filtered");
    expect(expenseCountLabel(0, true)).toBe("0 expenses · filtered");
  });
});

describe("chip labels", () => {
  it("names the chosen categories, or counts them", () => {
    expect(categoryChipLabel([])).toBe("Category");
    expect(categoryChipLabel(["Groceries"])).toBe("Groceries");
    expect(categoryChipLabel(["Groceries", "Transport", "Bills"])).toBe(
      "3 categories",
    );
  });

  it("lists the chosen payment methods", () => {
    expect(paymentChipLabel([])).toBe("Payment");
    expect(paymentChipLabel(["upi"])).toBe("UPI");
    expect(paymentChipLabel(["upi", "cash"])).toBe("UPI, Cash");
  });

  it("describes the amount range in whole rupees", () => {
    expect(amountChipLabel(null, null)).toBe("Amount");
    expect(amountChipLabel(50_000, 200_000)).toBe("₹500 – ₹2,000");
    expect(amountChipLabel(50_000, null)).toBe("₹500+");
    expect(amountChipLabel(null, 12_500_000)).toBe("Up to ₹1,25,000");
    expect(amountChipLabel(0, null)).toBe("₹0+");
  });
});

describe("emptyListDescription", () => {
  it("names the cycle's dates", () => {
    expect(emptyListDescription("2026-10-25", "2026-11-24")).toBe(
      "Expenses you add between 25 Oct and 24 Nov will show up here, grouped by day.",
    );
  });
});

describe("deleteExpenseDescription", () => {
  it("names the row, its amount and its day", () => {
    expect(deleteExpenseDescription(expense({ date: "2026-11-15" }))).toBe(
      "Zomato dinner · ₹565 on Sun, 15 Nov will be removed from this cycle.",
    );
    expect(
      deleteExpenseDescription(expense({ note: null, amountPaise: 12_050 })),
    ).toBe(
      "Food & Dining · ₹120.50 on Mon, 16 Nov will be removed from this cycle.",
    );
  });
});

describe("select mode copy", () => {
  it("counts the selection", () => {
    expect(selectedCountLabel(3)).toBe("3 selected");
    expect(selectedCountLabel(1)).toBe("1 selected");
  });

  it("asks to delete one or several expenses", () => {
    expect(deleteExpensesTitle(3)).toBe("Delete 3 expenses?");
    expect(deleteExpensesTitle(1)).toBe("Delete 1 expense?");
  });

  it("says how much will be removed", () => {
    expect(deleteExpensesDescription(3, 160_500)).toBe(
      "3 expenses totalling ₹1,605 will be removed from this cycle.",
    );
    expect(deleteExpensesDescription(1, 12_050)).toBe(
      "1 expense totalling ₹120.50 will be removed from this cycle.",
    );
  });

  it("confirms the delete", () => {
    expect(expensesDeletedLabel(3)).toBe("3 expenses deleted");
    expect(expensesDeletedLabel(1)).toBe("Expense deleted");
  });
});

describe("showResultsLabel", () => {
  it("counts the matches", () => {
    expect(showResultsLabel(23)).toBe("Show 23 expenses");
    expect(showResultsLabel(1)).toBe("Show 1 expense");
    expect(showResultsLabel(0)).toBe("No matches");
  });
});

describe("expense sheet labels", () => {
  it("titles each step, Add or Edit on the entry step", () => {
    expect(expenseSheetTitle("detail", true)).toBe("Expense");
    expect(expenseSheetTitle("entry", false)).toBe("Add expense");
    expect(expenseSheetTitle("entry", true)).toBe("Edit expense");
    expect(expenseSheetTitle("categories", true)).toBe("All categories");
    expect(expenseSheetTitle("newCategory", false)).toBe("New category");
    expect(expenseSheetTitle("date", false)).toBe("Pick a date");
    expect(expenseSheetTitle("move", true)).toBe("Move to…");
  });

  it("confirms an expense saved with Save & add another", () => {
    expect(addedExpenseLabel(42_000, "Food & Dining")).toBe(
      "Added ₹420 · Food & Dining",
    );
    expect(addedExpenseLabel(12_500_050, "Rent")).toBe(
      "Added ₹1,25,000.50 · Rent",
    );
  });
});

describe("move copy", () => {
  it("asks whether to move one expense or the whole category", () => {
    expect(moveExpenseTitle("Groceries")).toBe("Move to Groceries?");
    expect(moveExpenseDescription(12, "Food & Dining")).toBe(
      "Move just this expense, or all 12 Food & Dining expenses?",
    );
    expect(moveAllLabel(12)).toBe("Move all 12");
  });

  it("confirms the move", () => {
    expect(movedExpensesLabel(1, "Groceries")).toBe("Moved to Groceries");
    expect(movedExpensesLabel(12, "Groceries")).toBe(
      "12 expenses moved to Groceries",
    );
  });
});
