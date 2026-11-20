import { create } from "zustand";

import type { ListedExpense } from "@/domain/expense-list";

/** What the confirmation shows about the expense, plus its id to delete. */
export type ExpenseToDelete = ListedExpense & { id: string };

type DeleteExpenseStore = {
  /** The expense waiting for confirmation; null when the dialog is closed. */
  expense: ExpenseToDelete | null;
  request: (expense: ExpenseToDelete) => void;
  dismiss: () => void;
};

/**
 * The "Delete this expense?" dialog (UI state). Row menus (and later the edit sheet) ask for
 * it with `requestDeleteExpense`; `DeleteExpenseDialog`, mounted once by the tabs layout,
 * shows it and deletes on confirm.
 */
export const useDeleteExpenseStore = create<DeleteExpenseStore>((set) => ({
  expense: null,
  request: (expense) => set({ expense }),
  dismiss: () => set({ expense: null }),
}));

/** Asks the user to confirm deleting an expense. Usable outside React. */
export function requestDeleteExpense(expense: ExpenseToDelete) {
  useDeleteExpenseStore.getState().request(expense);
}
