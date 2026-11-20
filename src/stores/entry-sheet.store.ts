import { create } from "zustand";

import type { Paise } from "@/domain/money";

/** Which add/edit entry sheet is up. */
export type EntrySheet = "expense" | "income";

/** Values a sheet opens with, e.g. the amount Home's "Income received?" prompt suggests. */
export type EntryPrefill = { amountPaise?: Paise };

type EntrySheetStore = {
  open: EntrySheet | null;
  prefill: EntryPrefill | null;
  /** The expense the expense sheet edits; null when it adds one. */
  editExpenseId: string | null;
  /** Shows that sheet, replacing any that is up. */
  show: (sheet: EntrySheet, prefill?: EntryPrefill) => void;
  /** Shows the expense sheet editing that expense. */
  editExpense: (expenseId: string) => void;
  /** Called when the sheet has gone (closed by the user or after saving). */
  hide: () => void;
};

/**
 * The Add expense / Add income sheets (UI state). The centre "+" in the tab bar opens them
 * from any tab; `EntrySheets` (mounted by the tabs layout) presents whichever is set.
 */
export const useEntrySheetStore = create<EntrySheetStore>((set) => ({
  open: null,
  prefill: null,
  editExpenseId: null,
  show: (sheet, prefill) =>
    set({ open: sheet, prefill: prefill ?? null, editExpenseId: null }),
  editExpense: (expenseId) =>
    set({ open: "expense", prefill: null, editExpenseId: expenseId }),
  hide: () => set({ open: null, prefill: null, editExpenseId: null }),
}));

/** Opens the Add expense sheet. Usable outside React (e.g. a deep link). */
export function openAddExpense() {
  useEntrySheetStore.getState().show("expense");
}

/** Opens the expense sheet on an existing expense (Edit expense; the form is T13). */
export function openEditExpense(expenseId: string) {
  useEntrySheetStore.getState().editExpense(expenseId);
}

/** Opens the Add income sheet, optionally pre-filled. Usable outside React. */
export function openAddIncome(prefill?: EntryPrefill) {
  useEntrySheetStore.getState().show("income", prefill);
}
