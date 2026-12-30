import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  SelectionBar,
  SelectModeHeader as SharedSelectModeHeader,
} from "@/components/ui/select-mode";
import { Text } from "@/components/ui/text";
import { deleteExpenses, useLedgerView } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import {
  useExpenseSelectionStore,
  useSelectedExpenseCount,
  useSelectedExpenseTotal,
} from "@/stores/expense-selection.store";
import { showSnackbar } from "@/stores/snackbar.store";
import type { SelectableExpense } from "@/types";

import {
  deleteExpensesDescription,
  deleteExpensesTitle,
  expensesDeletedLabel,
  selectedCountLabel,
} from "./labels";

/**
 * The Expenses header's top row in select mode: ✕ (leave select mode) · "3 selected" ·
 * "Select all" (hidden once everything listed is selected).
 */
export function SelectModeHeader({
  listed,
}: {
  /** The expenses the list shows now (after search and filters). */
  listed: readonly SelectableExpense[];
}) {
  const count = useSelectedExpenseCount();
  const clear = useExpenseSelectionStore((s) => s.clear);
  const selectAll = useExpenseSelectionStore((s) => s.selectAll);
  return (
    <SharedSelectModeHeader
      label={selectedCountLabel(count)}
      allSelected={count >= listed.length}
      onCancel={clear}
      onSelectAll={() => selectAll(listed)}
    />
  );
}

/**
 * Takes the tab bar's place while expenses are selected: "3 selected" and Delete, which asks
 * for confirmation first.
 */
export function ExpenseSelectionBar() {
  const count = useSelectedExpenseCount();
  const requestDelete = useExpenseSelectionStore((s) => s.requestDelete);
  return (
    <SelectionBar
      label={selectedCountLabel(count)}
      deleteLabel={deleteExpensesTitle(count).replace("?", "")}
      onDelete={requestDelete}
    />
  );
}

/**
 * "Delete 3 expenses?" with Cancel · Delete, for the selection. Delete soft-deletes them all
 * at once (medium haptic, "3 expenses deleted") and ends select mode.
 */
export function DeleteExpensesDialog() {
  const confirming = useExpenseSelectionStore((s) => s.confirming);
  const cancelDelete = useExpenseSelectionStore((s) => s.cancelDelete);
  const count = useSelectedExpenseCount();
  const total = useSelectedExpenseTotal();
  const usesCycles = useLedgerView().period === "cycles";

  const confirm = () => {
    const { selected, clear } = useExpenseSelectionStore.getState();
    const ids = Object.keys(selected);
    if (ids.length === 0) return;
    clear();
    triggerHaptic("medium");
    deleteExpenses(ids);
    showSnackbar({
      message: expensesDeletedLabel(ids.length),
      tone: "success",
      icon: "delete",
    });
  };

  return (
    <AlertDialog
      open={confirming && count > 0}
      onOpenChange={(open) => {
        if (!open) cancelDelete();
      }}
    >
      {confirming && count > 0 ? (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteExpensesTitle(count)}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteExpensesDescription(count, total, usesCycles)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={confirm}>
              <Text>Delete</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}
