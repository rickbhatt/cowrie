import { createContext, useContext } from "react";

/** Where the `Sheet` around a component is in its life. */
export type SheetState = {
  /** The sheet has started sliding up (its content is laid out and on screen). */
  opening: boolean;
  /** The sheet has come to rest open. */
  open: boolean;
  /** The sheet is closing; its content stays mounted while it slides away. */
  closing: boolean;
  /**
   * Counts the times the sheet has been brought up. Opening it again while it's still
   * closing turns it back up with the same content mounted, so mount-time work (autofocus)
   * keys on this instead.
   */
  presentation: number;
};

export const SheetStateContext = createContext<SheetState | null>(null);

/** The state of the `Sheet` around the caller; null outside one. */
export function useSheetState(): SheetState | null {
  return useContext(SheetStateContext);
}
