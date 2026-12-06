import { KeyboardController } from "react-native-keyboard-controller";

import { useHelpStore } from "@/stores/help.store";

import { isOverlayOpen } from "./overlays";

/**
 * Whether the screen is free: no sheet, dialog, menu, date picker, help sheet or keyboard up.
 * Sheets the app brings up by itself (announcements, the rating prompt) wait for it.
 */
export function screenIsFree(): boolean {
  return (
    !isOverlayOpen() &&
    !useHelpStore.getState().open &&
    !KeyboardController.isVisible()
  );
}
