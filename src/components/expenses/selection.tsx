import { View } from "react-native";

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
import { Button, StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { deleteExpenses } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import {
  useExpenseSelectionStore,
  useSelectedExpenseCount,
  useSelectedExpenseTotal,
} from "@/stores/expense-selection.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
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
  const allSelected = count >= listed.length;
  return (
    <View className="min-h-[52px] flex-row items-center gap-3">
      <StyledPressableScale
        accessibilityRole="button"
        accessibilityLabel="Cancel selection"
        onPress={() => {
          triggerHaptic("light");
          clear();
        }}
        className="size-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-card"
      >
        <DynamicIcon {...ICONS.close} size={20} className="text-foreground" />
      </StyledPressableScale>
      <Text
        variant="title"
        className="flex-1 tabular-nums"
        numberOfLines={1}
        accessibilityLiveRegion="polite"
      >
        {selectedCountLabel(count)}
      </Text>
      {allSelected ? null : (
        <Button
          variant="ghost"
          size="sm"
          labelClassName="text-[15px] font-extrabold text-brand-text"
          onPress={() => selectAll(listed)}
        >
          Select all
        </Button>
      )}
    </View>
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
    <View className="flex-1 flex-row items-center gap-3 px-3">
      <Text
        className="min-w-0 flex-1 text-[17px] font-extrabold tabular-nums"
        numberOfLines={1}
      >
        {selectedCountLabel(count)}
      </Text>
      <Button
        variant="destructive"
        size="action"
        haptic="medium"
        className="px-5"
        accessibilityLabel={deleteExpensesTitle(count).replace("?", "")}
        onPress={requestDelete}
      >
        <DynamicIcon {...ICONS.delete} size={20} />
        <Text>Delete</Text>
      </Button>
    </View>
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
              {deleteExpensesDescription(count, total)}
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
