import { useCallback } from "react";

import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import {
  useEntrySheetStore,
  type EntrySheet,
} from "@/stores/entry-sheet.store";

const TITLES: Record<EntrySheet, string> = {
  expense: "Add expense",
  income: "Add income",
};

/** One entry sheet, presented while the store says it is open. */
function EntrySheetModal({ sheet }: { sheet: EntrySheet }) {
  const isOpen = useEntrySheetStore((s) => s.open === sheet);
  const editing = useEntrySheetStore(
    (s) => sheet === "expense" && s.editExpenseId !== null,
  );
  const onUserClose = useCallback(() => {
    // Only clear the store if it still names this sheet (not when switching to the other).
    const store = useEntrySheetStore.getState();
    if (store.open === sheet) store.hide();
  }, [sheet]);
  const sheetProps = useControlledSheet(isOpen, onUserClose);

  return (
    <Sheet {...sheetProps} title={editing ? "Edit expense" : TITLES[sheet]} />
  );
}

/**
 * The Add expense and Add income sheets, driven by `useEntrySheetStore` so the tab bar's
 * centre "+" (and later deep links) can open them from any tab. Mounted once by the tabs
 * layout. The forms come with the Add expense (T13) and Add income (T14) sheets.
 */
export function EntrySheets() {
  return (
    <>
      <EntrySheetModal sheet="expense" />
      <EntrySheetModal sheet="income" />
    </>
  );
}
