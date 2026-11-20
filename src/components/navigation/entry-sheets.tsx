import { useCallback } from "react";

import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import {
  useEntrySheetStore,
  type EntrySheet,
} from "@/stores/entry-sheet.store";

/** The Add income sheet, presented while the store says it is open (form: T14). */
function IncomeSheet() {
  const sheet: EntrySheet = "income";
  const isOpen = useEntrySheetStore((s) => s.open === sheet);
  const onUserClose = useCallback(() => {
    // Only clear the store if it still names this sheet (not when switching to the other).
    const store = useEntrySheetStore.getState();
    if (store.open === sheet) store.hide();
  }, [sheet]);
  const sheetProps = useControlledSheet(isOpen, onUserClose);

  return <Sheet {...sheetProps} title="Add income" />;
}

/**
 * The Add expense and Add income sheets, driven by `useEntrySheetStore` so the tab bar's
 * centre "+" (and later deep links) can open them from any tab. Mounted once by the tabs
 * layout. The Add income form comes with T14.
 */
export function EntrySheets() {
  return (
    <>
      <ExpenseSheet />
      <IncomeSheet />
    </>
  );
}
