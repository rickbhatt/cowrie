import { create } from "zustand";

import type { PaymentMethod } from "@/domain/entries";
import { NO_FILTERS, type ExpenseFilters } from "@/domain/expense-list";
import type { Paise } from "@/domain/money";

/** The Expenses filter chips, each with its own sheet. */
export type ExpenseFilterSheet = "category" | "payment" | "amount";

type ExpenseFiltersStore = {
  search: string;
  filters: ExpenseFilters;
  /** The filter sheet that is up, if any. */
  sheet: ExpenseFilterSheet | null;
  setSearch: (search: string) => void;
  /** Adds the category to the filter, or takes it out. */
  toggleCategory: (categoryId: string) => void;
  /** Adds the payment method to the filter, or takes it out. */
  togglePaymentMethod: (method: PaymentMethod) => void;
  setAmountRange: (minPaise: Paise | null, maxPaise: Paise | null) => void;
  /** Clears one filter. */
  clear: (filter: ExpenseFilterSheet) => void;
  /** Clears the search and every filter. */
  clearAll: () => void;
  openSheet: (sheet: ExpenseFilterSheet) => void;
  /** Called when the sheet has gone. */
  closeSheet: () => void;
};

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

/**
 * The Expenses list's search and filters (UI state). Kept across tabs and cycles, so going
 * to Home and back, or picking another cycle, keeps what the list is narrowed to.
 */
export const useExpenseFiltersStore = create<ExpenseFiltersStore>((set) => ({
  search: "",
  filters: NO_FILTERS,
  sheet: null,
  setSearch: (search) => set({ search }),
  toggleCategory: (categoryId) =>
    set(({ filters }) => ({
      filters: {
        ...filters,
        categoryIds: toggle(filters.categoryIds, categoryId),
      },
    })),
  togglePaymentMethod: (method) =>
    set(({ filters }) => ({
      filters: {
        ...filters,
        paymentMethods: toggle(filters.paymentMethods, method),
      },
    })),
  setAmountRange: (minPaise, maxPaise) =>
    set(({ filters }) => ({ filters: { ...filters, minPaise, maxPaise } })),
  clear: (filter) =>
    set(({ filters }) => ({
      filters:
        filter === "category"
          ? { ...filters, categoryIds: [] }
          : filter === "payment"
            ? { ...filters, paymentMethods: [] }
            : { ...filters, minPaise: null, maxPaise: null },
    })),
  clearAll: () => set({ search: "", filters: NO_FILTERS }),
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
}));
