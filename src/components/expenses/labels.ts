/*
 * Copy for the Expenses list, as pure functions of the data so every state is unit-tested.
 */
import { money } from "@/components/home/labels";
import { ADD_TO_TITLE } from "@/components/ledgers/labels";
import { formatDayMonth, formatWeekdayDayMonth } from "@/domain/dates";
import { PAYMENT_METHOD_LABELS } from "@/domain/entries";
import { formatINR } from "@/domain/money";
import type {
  CalendarDate,
  ExpenseSheetPane,
  ListedExpense,
  Paise,
  PaymentMethod,
} from "@/types";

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

/** Under "Nothing spent this cycle" (or "yet", with Cycles off; `end` can be null then). */
export function emptyListDescription(
  start: CalendarDate,
  end: CalendarDate | null,
): string {
  if (end === null) {
    return `Expenses you add from ${formatDayMonth(start)} on will show up here, grouped by day.`;
  }
  return `Expenses you add between ${formatDayMonth(start)} and ${formatDayMonth(end)} will show up here, grouped by day.`;
}

/** The delete confirmation: "Swiggy order · ₹420 on Sun, 15 Nov will be removed from this cycle." */
export function deleteExpenseDescription(
  expense: ListedExpense,
  usesCycles = true,
): string {
  const { title } = expenseRowText(expense);
  return `${title} · ${formatINR(expense.amountPaise)} on ${formatWeekdayDayMonth(expense.date)} will be removed from this ${usesCycles ? "cycle" : "ledger"}.`;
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
  usesCycles = true,
): string {
  return `${expensesNoun(count)} totalling ${formatINR(totalPaise)} will be removed from this ${usesCycles ? "cycle" : "ledger"}.`;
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
    case "move":
      return "Move to…";
    case "ledger":
      return ADD_TO_TITLE;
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

/** The move dialog's title: "Move to Groceries?". */
export function moveExpenseTitle(targetName: string): string {
  return `Move to ${targetName}?`;
}

/** Under it: "Move just this expense, or all 12 Food & Dining expenses?". */
export function moveExpenseDescription(
  count: number,
  categoryName: string,
): string {
  return `Move just this expense, or all ${count} ${categoryName} expenses?`;
}

/** The dialog's move-all button: "Move all 12". */
export function moveAllLabel(count: number): string {
  return `Move all ${count}`;
}

/** The snackbar after a move: "Moved to Groceries", "12 expenses moved to Groceries". */
export function movedExpensesLabel(count: number, targetName: string): string {
  return count === 1
    ? `Moved to ${targetName}`
    : `${expensesNoun(count)} moved to ${targetName}`;
}
