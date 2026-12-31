import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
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
import { useCloseWhenRemoved } from "@/components/ui/use-close-when-removed";
import { deleteIncome, useIncomeExists, useLedgerView } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import {
  requestDeleteIncome,
  useDeleteIncomeStore,
} from "@/stores/delete-income.store";
import { openEditIncome } from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { IncomeToDelete } from "@/types";

import { deleteIncomeDescription, incomeMenuLabel } from "./labels";

/**
 * The ⋯ at the end of an income row: Edit · Delete, as on expense rows. Edit opens the income
 * sheet on it; Delete asks first. `bottomInset` keeps the menu clear of the screen's pinned
 * Add income bar.
 */
export function IncomeMenu({
  income,
  bottomInset,
}: {
  income: IncomeToDelete;
  bottomInset: number;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) triggerHaptic("light");
      }}
    >
      <DropdownMenuTrigger
        accessibilityLabel={incomeMenuLabel(income)}
        hitSlop={4}
        className="size-10 items-center justify-center rounded-xl active:bg-accent"
      >
        <DynamicIcon
          {...ICONS.more}
          size={20}
          className="text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        insets={{ top: top + 8, bottom: bottomInset + 8, left: 16, right: 16 }}
      >
        <DropdownMenuItem
          className="gap-3 rounded-[10px]"
          onPress={() => openEditIncome(income.id)}
        >
          <DynamicIcon {...ICONS.note} size={18} />
          <Text className="text-base font-bold">Edit</Text>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="gap-3 rounded-[10px]"
          onPress={() => requestDeleteIncome(income)}
        >
          <DynamicIcon {...ICONS.delete} size={18} />
          <Text className="text-base font-extrabold">Delete</Text>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * "Delete this income?" with Cancel · Delete, for the income in `useDeleteIncomeStore`. Delete
 * soft-deletes it (medium haptic, "Income deleted") and runs the request's `onDeleted`.
 * Mounted once by the tabs layout.
 */
export function DeleteIncomeDialog() {
  const income = useDeleteIncomeStore((s) => s.income);
  const onDeleted = useDeleteIncomeStore((s) => s.onDeleted);
  const dismiss = useDeleteIncomeStore((s) => s.dismiss);

  const exists = useIncomeExists(income?.id);
  useCloseWhenRemoved(income !== null && !exists, "income", dismiss);

  const usesCycles = useLedgerView().period === "cycles";

  const confirm = () => {
    if (!income) return;
    dismiss();
    triggerHaptic("medium");
    deleteIncome(income.id);
    onDeleted?.();
    showSnackbar({
      message: "Income deleted",
      tone: "success",
      icon: "delete",
    });
  };

  return (
    <AlertDialog
      open={income !== null}
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      {income ? (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this income?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteIncomeDescription(income, usesCycles)}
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
