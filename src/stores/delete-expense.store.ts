import { create } from "zustand";

import type { ListedExpense } from "@/domain/expense-list";

/** What the confirmation shows about the expense, plus its id to delete. */
export type ExpenseToDelete = ListedExpense & { id: string };

type DeleteExpenseStore = {
  /** The expense waiting for confirmation; null when the dialog is closed. */
  expense: ExpenseToDelete | null;
  /** Runs once the expense is deleted (the edit sheet closes itself). */
  onDeleted: (() => void) | null;
  request: (expense: ExpenseToDelete, onDeleted?: () => void) => void;
  dismiss: () => void;
};

/**
 * The "Delete this expense?" dialog (UI state). Row menus and the edit sheet ask for
 * it with `requestDeleteExpense`; `DeleteExpenseDialog`, mounted once by the tabs layout,
 * shows it and deletes on confirm.
 */
export const useDeleteExpenseStore = create<DeleteExpenseStore>((set) => ({
  expense: null,
  onDeleted: null,
  request: (expense, onDeleted) =>
    set({ expense, onDeleted: onDeleted ?? null }),
  dismiss: () => set({ expense: null, onDeleted: null }),
}));

/**
 * Asks the user to confirm deleting an expense; `onDeleted` runs if they do. Usable outside
 * React.
 */
export function requestDeleteExpense(
  expense: ExpenseToDelete,
  onDeleted?: () => void,
) {
  useDeleteExpenseStore.getState().request(expense, onDeleted);
}
