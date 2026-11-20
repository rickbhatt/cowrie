import { create } from "zustand";

import type { CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

/** Which add/edit entry sheet is up. */
export type EntrySheet = "expense" | "income";

/**
 * Values a sheet opens with: the amount Home's income prompt suggests, or the date the
 * Income list adds to when it shows a finished cycle.
 */
export type EntryPrefill = { amountPaise?: Paise; date?: CalendarDate };

type EntrySheetStore = {
  open: EntrySheet | null;
  prefill: EntryPrefill | null;
  /** The expense the expense sheet edits; null when it adds one. */
  editExpenseId: string | null;
  /** The income the income sheet edits; null when it adds one. */
  editIncomeId: string | null;
  /** Shows that sheet, replacing any that is up. */
  show: (sheet: EntrySheet, prefill?: EntryPrefill) => void;
  /** Shows the expense sheet editing that expense. */
  editExpense: (expenseId: string) => void;
  /** Shows the income sheet editing that income. */
  editIncome: (incomeId: string) => void;
  /** Called when the sheet has gone (closed by the user or after saving). */
  hide: () => void;
};

const CLOSED = {
  open: null,
  prefill: null,
  editExpenseId: null,
  editIncomeId: null,
} as const;

/**
 * The Add expense / Add income sheets (UI state). The centre "+" in the tab bar opens them
 * from any tab; `EntrySheets` (mounted by the tabs layout) presents whichever is set.
 */
export const useEntrySheetStore = create<EntrySheetStore>((set) => ({
  ...CLOSED,
  show: (sheet, prefill) =>
    set({ ...CLOSED, open: sheet, prefill: prefill ?? null }),
  editExpense: (expenseId) =>
    set({ ...CLOSED, open: "expense", editExpenseId: expenseId }),
  editIncome: (incomeId) =>
    set({ ...CLOSED, open: "income", editIncomeId: incomeId }),
  hide: () => set(CLOSED),
}));

/** Opens the Add expense sheet. Usable outside React (e.g. a deep link). */
export function openAddExpense() {
  useEntrySheetStore.getState().show("expense");
}

/** Opens the expense sheet on an existing expense (Edit expense). */
export function openEditExpense(expenseId: string) {
  useEntrySheetStore.getState().editExpense(expenseId);
}

/** Opens the Add income sheet, optionally pre-filled. Usable outside React. */
export function openAddIncome(prefill?: EntryPrefill) {
  useEntrySheetStore.getState().show("income", prefill);
}

/** Opens the income sheet on an existing income (Edit income). */
export function openEditIncome(incomeId: string) {
  useEntrySheetStore.getState().editIncome(incomeId);
}
