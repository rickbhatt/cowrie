import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  TAB_BAR_OVERHANG,
  useTabBarHeight,
} from "@/components/navigation/tab-bar-metrics";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Text } from "@/components/ui/text";
import { deleteExpense } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import {
  requestDeleteExpense,
  useDeleteExpenseStore,
  type ExpenseToDelete,
} from "@/stores/delete-expense.store";
import { openEditExpense } from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

import { deleteExpenseDescription, expenseMenuLabel } from "./labels";

/**
 * The ⋯ at the end of an expense row (Expenses list, Home's Recent): a 44 target with a muted
 * icon that opens Edit · Delete. Edit opens the expense sheet on it; Delete asks first.
 */
export function ExpenseMenu({ expense }: { expense: ExpenseToDelete }) {
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) triggerHaptic("light");
      }}
    >
      <DropdownMenuTrigger
        accessibilityLabel={expenseMenuLabel(expense)}
        hitSlop={4}
        className="-my-1 -mr-3 -ml-1 size-11 items-center justify-center rounded-full active:bg-accent"
      >
        <DynamicIcon
          {...ICONS.more}
          size={18}
          className="text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        // Keep clear of the status bar and of the tab bar with its raised "+".
        insets={{
          top: top + 8,
          bottom: tabBarHeight + TAB_BAR_OVERHANG + 8,
          left: 16,
          right: 16,
        }}
      >
        <DropdownMenuItem onPress={() => openEditExpense(expense.id)}>
          <DynamicIcon {...ICONS.note} size={18} />
          <Text>Edit</Text>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onPress={() => requestDeleteExpense(expense)}
        >
          <DynamicIcon {...ICONS.delete} size={18} />
          <Text>Delete</Text>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * "Delete this expense?" with Cancel · Delete, for the expense in `useDeleteExpenseStore`.
 * Delete soft-deletes it (medium haptic, "Expense deleted") and runs the request's
 * `onDeleted`; there's no Undo. Mounted once by the tabs layout.
 */
export function DeleteExpenseDialog() {
  const expense = useDeleteExpenseStore((s) => s.expense);
  const onDeleted = useDeleteExpenseStore((s) => s.onDeleted);
  const dismiss = useDeleteExpenseStore((s) => s.dismiss);

  const confirm = () => {
    if (!expense) return;
    dismiss();
    triggerHaptic("medium");
    deleteExpense(expense.id);
    onDeleted?.();
    showSnackbar({ message: "Expense deleted", icon: "delete" });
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
              {deleteExpenseDescription(expense)}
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
