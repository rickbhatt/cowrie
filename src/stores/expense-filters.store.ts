import { create } from "zustand";

import { NO_FILTERS } from "@/domain/expense-list";
import type {
  ExpenseFilters,
  ExpenseFilterSheet,
  Paise,
  PaymentMethod,
} from "@/types";

type ExpenseFiltersStore = {
  search: string;
  /** The filters the list is narrowed to. */
  filters: ExpenseFilters;
  /**
   * The filters being chosen in the open sheet. They start from `filters` when a sheet
   * opens and only reach the list when the sheet's "Show …" button applies them.
   */
  draft: ExpenseFilters;
  /** The filter sheet that is up, if any. */
  sheet: ExpenseFilterSheet | null;
  setSearch: (search: string) => void;
  /** Adds the category to the draft, or takes it out. */
  toggleCategory: (categoryId: string) => void;
  /** Adds the payment method to the draft, or takes it out. */
  togglePaymentMethod: (method: PaymentMethod) => void;
  setAmountRange: (minPaise: Paise | null, maxPaise: Paise | null) => void;
  /** Clears one filter in the draft (the sheet's Clear). */
  clearDraft: (filter: ExpenseFilterSheet) => void;
  /** Clears one applied filter (a filter chip's ✕). */
  clear: (filter: ExpenseFilterSheet) => void;
  /** Clears the search and every filter. */
  clearAll: () => void;
  /** Opens a sheet with the draft set to the applied filters. */
  openSheet: (sheet: ExpenseFilterSheet) => void;
  /** Applies the draft to the list and closes the sheet. */
  apply: () => void;
  /** Called when the sheet has gone; an unapplied draft is dropped. */
  closeSheet: () => void;
};

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function without(
  filters: ExpenseFilters,
  filter: ExpenseFilterSheet,
): ExpenseFilters {
  return filter === "category"
    ? { ...filters, categoryIds: [] }
    : filter === "payment"
      ? { ...filters, paymentMethods: [] }
      : { ...filters, minPaise: null, maxPaise: null };
}

/**
 * The Expenses list's search and filters (UI state). Kept across tabs and cycles, so going
 * to Home and back, or picking another cycle, keeps what the list is narrowed to.
 */
export const useExpenseFiltersStore = create<ExpenseFiltersStore>((set) => ({
  search: "",
  filters: NO_FILTERS,
  draft: NO_FILTERS,
  sheet: null,
  setSearch: (search) => set({ search }),
  toggleCategory: (categoryId) =>
    set(({ draft }) => ({
      draft: { ...draft, categoryIds: toggle(draft.categoryIds, categoryId) },
    })),
  togglePaymentMethod: (method) =>
    set(({ draft }) => ({
      draft: {
        ...draft,
        paymentMethods: toggle(draft.paymentMethods, method),
      },
    })),
  setAmountRange: (minPaise, maxPaise) =>
    set(({ draft }) => ({ draft: { ...draft, minPaise, maxPaise } })),
  clearDraft: (filter) =>
    set(({ draft }) => ({ draft: without(draft, filter) })),
  clear: (filter) =>
    set(({ filters }) => ({ filters: without(filters, filter) })),
  clearAll: () => set({ search: "", filters: NO_FILTERS, draft: NO_FILTERS }),
  openSheet: (sheet) => set(({ filters }) => ({ sheet, draft: filters })),
  apply: () => set(({ draft }) => ({ filters: draft, sheet: null })),
  closeSheet: () => set({ sheet: null }),
}));
