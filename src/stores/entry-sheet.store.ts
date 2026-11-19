import { create } from "zustand";

/** Which add/edit entry sheet is up. */
export type EntrySheet = "expense" | "income";

type EntrySheetStore = {
  open: EntrySheet | null;
  /** Shows that sheet, replacing any that is up. */
  show: (sheet: EntrySheet) => void;
  /** Called when the sheet has gone (closed by the user or after saving). */
  hide: () => void;
};

/**
 * The Add expense / Add income sheets (UI state). The centre "+" in the tab bar opens them
 * from any tab; `EntrySheets` (mounted by the tabs layout) presents whichever is set.
 */
export const useEntrySheetStore = create<EntrySheetStore>((set) => ({
  open: null,
  show: (sheet) => set({ open: sheet }),
  hide: () => set({ open: null }),
}));

/** Opens the Add expense sheet. Usable outside React (e.g. a deep link). */
export function openAddExpense() {
  useEntrySheetStore.getState().show("expense");
}

/** Opens the Add income sheet. Usable outside React. */
export function openAddIncome() {
  useEntrySheetStore.getState().show("income");
}
