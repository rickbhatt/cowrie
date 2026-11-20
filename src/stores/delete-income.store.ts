import { create } from "zustand";

import type { Income } from "@/data";

/** What the confirmation shows about the income, plus its id to delete. */
export type IncomeToDelete = Pick<
  Income,
  "id" | "amountPaise" | "date" | "note"
>;

type DeleteIncomeStore = {
  /** The income waiting for confirmation; null when the dialog is closed. */
  income: IncomeToDelete | null;
  /** Runs once the income is deleted (the edit sheet closes itself). */
  onDeleted: (() => void) | null;
  request: (income: IncomeToDelete, onDeleted?: () => void) => void;
  dismiss: () => void;
};

/**
 * The "Delete this income?" dialog (UI state). Row menus and the edit sheet ask for it with
 * `requestDeleteIncome`; `DeleteIncomeDialog`, mounted once by the tabs layout, shows it and
 * deletes on confirm.
 */
export const useDeleteIncomeStore = create<DeleteIncomeStore>((set) => ({
  income: null,
  onDeleted: null,
  request: (income, onDeleted) => set({ income, onDeleted: onDeleted ?? null }),
  dismiss: () => set({ income: null, onDeleted: null }),
}));

/** Asks the user to confirm deleting an income; `onDeleted` runs if they do. */
export function requestDeleteIncome(
  income: IncomeToDelete,
  onDeleted?: () => void,
) {
  useDeleteIncomeStore.getState().request(income, onDeleted);
}
