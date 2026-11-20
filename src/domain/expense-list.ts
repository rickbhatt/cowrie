/*
 * The Expenses list: search, filters and grouping by day. Pure functions over any expense
 * shape that has the fields they read, so they work on rows from the data layer as-is.
 */
import type { CalendarDate } from "./dates";
import type { PaymentMethod } from "./entries";
import type { Paise } from "./money";

/** What the list needs from an expense. */
export type ListedExpense = {
  amountPaise: Paise;
  date: CalendarDate;
  note: string | null;
  paymentMethod: string;
  categoryId: string;
  category: { name: string };
};

/**
 * The Expenses filters. An empty list or a null bound means "any". Within a filter the
 * choices are alternatives (Food or Transport); the filters and the search all have to match.
 */
export type ExpenseFilters = {
  categoryIds: readonly string[];
  paymentMethods: readonly PaymentMethod[];
  /** Smallest amount shown, inclusive. */
  minPaise: Paise | null;
  /** Largest amount shown, inclusive. */
  maxPaise: Paise | null;
};

export const NO_FILTERS: ExpenseFilters = {
  categoryIds: [],
  paymentMethods: [],
  minPaise: null,
  maxPaise: null,
};

export function hasAmountFilter(filters: ExpenseFilters): boolean {
  return filters.minPaise !== null || filters.maxPaise !== null;
}

/** Whether any filter is set (the search doesn't count). */
export function hasFilters(filters: ExpenseFilters): boolean {
  return (
    filters.categoryIds.length > 0 ||
    filters.paymentMethods.length > 0 ||
    hasAmountFilter(filters)
  );
}

/** The search's words, lower case. Blank → none. */
function searchTerms(search: string): string[] {
  return search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Whether an expense matches a search: every word appears in its note or its category's
 * name, ignoring case ("swig ord" finds "Swiggy order"). A blank search matches everything.
 */
export function matchesSearch(expense: ListedExpense, search: string): boolean {
  const terms = searchTerms(search);
  if (terms.length === 0) return true;
  const haystack =
    `${expense.note ?? ""} ${expense.category.name}`.toLocaleLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function matchesFilters(
  expense: ListedExpense,
  filters: ExpenseFilters,
): boolean {
  const { categoryIds, paymentMethods, minPaise, maxPaise } = filters;
  if (categoryIds.length > 0 && !categoryIds.includes(expense.categoryId)) {
    return false;
  }
  if (
    paymentMethods.length > 0 &&
    !(paymentMethods as readonly string[]).includes(expense.paymentMethod)
  ) {
    return false;
  }
  if (minPaise !== null && expense.amountPaise < minPaise) return false;
  if (maxPaise !== null && expense.amountPaise > maxPaise) return false;
  return true;
}

/** The expenses that match both the search and the filters, in their original order. */
export function filterExpenses<T extends ListedExpense>(
  expenses: readonly T[],
  search: string,
  filters: ExpenseFilters,
): T[] {
  return expenses.filter(
    (e) => matchesSearch(e, search) && matchesFilters(e, filters),
  );
}

export function totalPaise(expenses: readonly { amountPaise: Paise }[]): Paise {
  return expenses.reduce((sum, e) => sum + e.amountPaise, 0);
}

export type DayGroup<T> = {
  date: CalendarDate;
  totalPaise: Paise;
  expenses: T[];
};

/**
 * Groups expenses by date, each day with its total. Expects them newest first (as the data
 * layer lists them) and keeps that order, within and across days.
 */
export function groupByDay<T extends ListedExpense>(
  expenses: readonly T[],
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const expense of expenses) {
    const last = groups[groups.length - 1];
    if (last && last.date === expense.date) {
      last.expenses.push(expense);
      last.totalPaise += expense.amountPaise;
    } else {
      groups.push({
        date: expense.date,
        totalPaise: expense.amountPaise,
        expenses: [expense],
      });
    }
  }
  return groups;
}
