/*
 * Copy for the Expenses list, as pure functions of the data so every state is unit-tested.
 */
import { money } from "@/components/home/labels";
import {
  formatDayMonth,
  formatWeekdayDayMonth,
  type CalendarDate,
} from "@/domain/dates";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/domain/entries";
import type { ListedExpense } from "@/domain/expense-list";
import { formatINR, type Paise } from "@/domain/money";

function methodLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method;
}

/**
 * A row's two lines: the note over "Category · UPI", or, without a note, the category over
 * the payment method.
 */
export function expenseRowText(expense: ListedExpense): {
  title: string;
  subtitle: string;
} {
  const method = methodLabel(expense.paymentMethod);
  return expense.note
    ? { title: expense.note, subtitle: `${expense.category.name} · ${method}` }
    : { title: expense.category.name, subtitle: method };
}

/** The line over the list: "41 expenses", "1 expense", "23 expenses · filtered". */
export function expenseCountLabel(count: number, filtered: boolean): string {
  const noun = count === 1 ? "expense" : "expenses";
  return `${count} ${noun}${filtered ? " · filtered" : ""}`;
}

/** The Category chip: "Category", "Groceries", "3 categories". */
export function categoryChipLabel(names: readonly string[]): string {
  if (names.length === 0) return "Category";
  if (names.length === 1) return names[0];
  return `${names.length} categories`;
}

/** The Payment chip: "Payment", "UPI", "UPI, Cash". */
export function paymentChipLabel(methods: readonly PaymentMethod[]): string {
  if (methods.length === 0) return "Payment";
  return methods.map(methodLabel).join(", ");
}

/** The Amount chip: "Amount", "₹500 – ₹2,000", "₹500+", "Up to ₹2,000". */
export function amountChipLabel(
  minPaise: Paise | null,
  maxPaise: Paise | null,
): string {
  if (minPaise !== null && maxPaise !== null) {
    return `${money(minPaise)} – ${money(maxPaise)}`;
  }
  if (minPaise !== null) return `${money(minPaise)}+`;
  if (maxPaise !== null) return `Up to ${money(maxPaise)}`;
  return "Amount";
}

/** Under "Nothing spent this cycle". */
export function emptyListDescription(
  start: CalendarDate,
  end: CalendarDate,
): string {
  return `Expenses you add between ${formatDayMonth(start)} and ${formatDayMonth(end)} will show up here, grouped by day.`;
}

/** The delete confirmation: "Swiggy order · ₹420 on Sun, 15 Nov will be removed from this cycle." */
export function deleteExpenseDescription(expense: ListedExpense): string {
  const { title } = expenseRowText(expense);
  return `${title} · ${formatINR(expense.amountPaise)} on ${formatWeekdayDayMonth(expense.date)} will be removed from this cycle.`;
}

function expensesNoun(count: number): string {
  return `${count} ${count === 1 ? "expense" : "expenses"}`;
}

/** Select mode's header: "3 selected". */
export function selectedCountLabel(count: number): string {
  return `${count} selected`;
}

/** The bulk delete confirmation's title: "Delete 3 expenses?", "Delete 1 expense?". */
export function deleteExpensesTitle(count: number): string {
  return `Delete ${expensesNoun(count)}?`;
}

/** Under it: "3 expenses totalling ₹1,605 will be removed from this cycle." */
export function deleteExpensesDescription(
  count: number,
  totalPaise: Paise,
): string {
  return `${expensesNoun(count)} totalling ${formatINR(totalPaise)} will be removed from this cycle.`;
}

/** The snackbar after a bulk delete: "3 expenses deleted", "Expense deleted". */
export function expensesDeletedLabel(count: number): string {
  return count === 1 ? "Expense deleted" : `${expensesNoun(count)} deleted`;
}

/** The filter sheet's main button: "Show 23 expenses", "Show 1 expense", "No matches". */
export function showResultsLabel(count: number): string {
  if (count === 0) return "No matches";
  return `Show ${count} ${count === 1 ? "expense" : "expenses"}`;
}

/** The steps of the expense sheet: an expense's details, and the Add / Edit form. */
export type ExpenseSheetPane =
  "detail" | "entry" | "categories" | "newCategory" | "date";

/** The expense sheet's title for a step: "Expense", "Add expense", "Edit expense"… */
export function expenseSheetTitle(
  pane: ExpenseSheetPane,
  editing: boolean,
): string {
  switch (pane) {
    case "detail":
      return "Expense";
    case "categories":
      return "All categories";
    case "newCategory":
      return "New category";
    case "date":
      return "Pick a date";
    default:
      return editing ? "Edit expense" : "Add expense";
  }
}

/** The line under the title after "Save & add another": "Added ₹420 · Food & Dining". */
export function addedExpenseLabel(
  amountPaise: Paise,
  categoryName: string,
): string {
  return `Added ${formatINR(amountPaise)} · ${categoryName}`;
}
