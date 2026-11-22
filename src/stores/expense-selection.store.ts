import { create } from "zustand";

import type { Paise } from "@/domain/money";

/** What select mode keeps about an expense: its id and amount, for the bar's total. */
export type SelectableExpense = { id: string; amountPaise: Paise };

type ExpenseSelectionStore = {
  /** Selected expenses, id → amount. Empty = not in select mode. */
  selected: Record<string, Paise>;
  /** The "Delete N expenses?" dialog is open. */
  confirming: boolean;
  /** Selects the expense, or unselects it; unselecting the last one ends select mode. */
  toggle: (expense: SelectableExpense) => void;
  /** Adds every given expense to the selection. */
  selectAll: (expenses: readonly SelectableExpense[]) => void;
  /**
   * Keeps only the selected expenses still in `expenses` (the list after search, filters or a
   * delete elsewhere). Leaves the state alone when nothing drops out.
   */
  retain: (expenses: readonly SelectableExpense[]) => void;
  /** Ends select mode. */
  clear: () => void;
  requestDelete: () => void;
  cancelDelete: () => void;
};

/**
 * Select mode on the Expenses list (UI state). A long-press on a row starts it; the
 * screen's header and the tab bar's selection bar read it.
 */
export const useExpenseSelectionStore = create<ExpenseSelectionStore>(
  (set, get) => ({
    selected: {},
    confirming: false,
    toggle: ({ id, amountPaise }) => {
      const selected = { ...get().selected };
      if (id in selected) delete selected[id];
      else selected[id] = amountPaise;
      set({ selected });
    },
    selectAll: (expenses) => {
      const selected = { ...get().selected };
      for (const e of expenses) selected[e.id] = e.amountPaise;
      set({ selected });
    },
    retain: (expenses) => {
      const current = get().selected;
      const ids = Object.keys(current);
      if (ids.length === 0) return;
      const next: Record<string, Paise> = {};
      for (const e of expenses) {
        if (e.id in current) next[e.id] = e.amountPaise;
      }
      const changed =
        Object.keys(next).length !== ids.length ||
        ids.some((id) => next[id] !== current[id]);
      if (!changed) return;
      const empty = Object.keys(next).length === 0;
      set({ selected: next, confirming: empty ? false : get().confirming });
    },
    clear: () => set({ selected: {}, confirming: false }),
    requestDelete: () => {
      if (Object.keys(get().selected).length > 0) set({ confirming: true });
    },
    cancelDelete: () => set({ confirming: false }),
  }),
);

/** How many expenses are selected; 0 when not in select mode. */
export function useSelectedExpenseCount(): number {
  return useExpenseSelectionStore((s) => Object.keys(s.selected).length);
}

/** The selected expenses' total, in paise. */
export function useSelectedExpenseTotal(): Paise {
  return useExpenseSelectionStore((s) =>
    Object.values(s.selected).reduce((sum, paise) => sum + paise, 0),
  );
}
