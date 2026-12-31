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
import { Text } from "@/components/ui/text";
import { useCloseWhenRemoved } from "@/components/ui/use-close-when-removed";
import { deleteExpense, useExpenseExists, useLedgerView } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { useDeleteExpenseStore } from "@/stores/delete-expense.store";
import { showSnackbar } from "@/stores/snackbar.store";

import { deleteExpenseDescription } from "./labels";

/**
 * "Delete this expense?" with Cancel · Delete, for the expense in `useDeleteExpenseStore`.
 * Delete soft-deletes it (medium haptic, "Expense deleted") and runs the request's
 * `onDeleted`; there's no Undo. Mounted once by the tabs layout.
 */
export function DeleteExpenseDialog() {
  const expense = useDeleteExpenseStore((s) => s.expense);
  const onDeleted = useDeleteExpenseStore((s) => s.onDeleted);
  const dismiss = useDeleteExpenseStore((s) => s.dismiss);

  const exists = useExpenseExists(expense?.id);
  useCloseWhenRemoved(expense !== null && !exists, "expense", dismiss);

  const usesCycles = useLedgerView().period === "cycles";

  const confirm = () => {
    if (!expense) return;
    dismiss();
    triggerHaptic("medium");
    deleteExpense(expense.id);
    onDeleted?.();
    showSnackbar({
      message: "Expense deleted",
      tone: "success",
      icon: "delete",
    });
  };

  return (
    <AlertDialog
      open={expense !== null}
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      {expense ? (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteExpenseDescription(expense, usesCycles)}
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
