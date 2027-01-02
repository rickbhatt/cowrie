import { useLayoutEffect } from "react";
import { create } from "zustand";

/** How many sheets are up (UI state). Snackbars move to the top of the screen over them. */
const useOpenSheetsStore = create<{ count: number }>(() => ({ count: 0 }));

const add = (n: number) =>
  useOpenSheetsStore.setState((s) => ({ count: s.count + n }));

const closers = new Set<() => void>();

/** Closes every sheet the user could close themselves, for a link that opens another screen. */
export function closeSheets(): void {
  for (const close of [...closers]) close();
}

/** Has `closeSheets` call `close`. Returns the function that stops it. */
export function onCloseSheets(close: () => void): () => void {
  closers.add(close);
  return () => {
    closers.delete(close);
  };
}

/** Whether a sheet is up, live. One that's sliding away no longer counts. */
export function useSheetIsUp(): boolean {
  return useOpenSheetsStore((s) => s.count > 0);
}

/**
 * Counts the calling sheet while `up` is true. A layout effect, so a snackbar shown as the
 * sheet closes is in its usual place before it's drawn.
 */
export function useSheetUpHold(up: boolean): void {
  useLayoutEffect(() => {
    if (!up) return;
    add(1);
    return () => add(-1);
  }, [up]);
}
