import { useEffect, useRef } from "react";

import { Sheet, useSheet } from "@/components/ui/bottom-sheet";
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
  const [ref, controls] = useSheet();
  const isOpen = useEntrySheetStore((s) => s.open === sheet);

  // Dismiss only a sheet that was open: gorhom's dismiss() on a never-presented modal
  // leaves it "dismissing", and it then skips rendering on every later present().
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) controls.open();
    else if (wasOpen.current) controls.close();
    wasOpen.current = isOpen;
  }, [isOpen, controls]);

  return (
    <Sheet
      ref={ref}
      title={TITLES[sheet]}
      onDismiss={() => {
        // Already gone, so the effect mustn't dismiss it again when the store clears.
        wasOpen.current = false;
        // Switching sheets dismisses this one while the store already names the other.
        const store = useEntrySheetStore.getState();
        if (store.open === sheet) store.hide();
      }}
    />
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
