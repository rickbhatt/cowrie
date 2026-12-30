import { useExpenseFiltersStore } from "./expense-filters.store";
import { useSelectedCycleStore } from "./selected-cycle.store";

/**
 * Drops what the tabs were narrowed to: the picked cycle and the Expenses search and filters.
 * They belong to one ledger (its cycles, its categories), so call it when the tabs move to
 * another ledger or the one they show changes.
 */
export function resetTabs() {
  useSelectedCycleStore.getState().select(null);
  useExpenseFiltersStore.getState().clearAll();
}
