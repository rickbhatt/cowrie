import { useEffect, useRef } from "react";
import { Keyboard } from "react-native";

import { showSnackbar } from "@/stores/snackbar.store";

/**
 * Closes a sheet or dialog about an entry that went away while it was up, and says why: in a
 * shared ledger someone else can delete it, or remove the user from the ledger.
 */
export function useCloseWhenRemoved(
  removed: boolean,
  entry: "expense" | "income",
  close: () => void,
): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!removed) return;
    Keyboard.dismiss();
    latest.current();
    showSnackbar({ message: `This ${entry} was removed` });
  }, [removed, entry]);
}
