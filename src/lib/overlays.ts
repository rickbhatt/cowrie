import { useEffect } from "react";

/*
 * How many sheets, dialogs, menus and date pickers are up right now. Shake for help stays
 * quiet while any is, so it never opens over (or under) something the user is busy with.
 */
let openOverlays = 0;

/** Whether a sheet, dialog, menu or date picker is open. */
export function isOverlayOpen(): boolean {
  return openOverlays > 0;
}

/** Counts the calling component as an open overlay while `open` is true (default: mounted). */
export function useOverlayHold(open = true) {
  useEffect(() => {
    if (!open) return;
    openOverlays += 1;
    return () => {
      openOverlays -= 1;
    };
  }, [open]);
}

/** `useOverlayHold` as an element, for overlays whose content only mounts while open. */
export function OverlayHold() {
  useOverlayHold();
  return null;
}
