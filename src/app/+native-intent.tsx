import { isAddExpenseLink } from "@/lib/deep-links";
import { openAddExpense } from "@/stores/entry-sheet.store";

/**
 * Rewrites links the system opens the app with. `wallettrace://add-expense` (the Android
 * app shortcut "Add expense") goes to Home with the Add expense sheet up, from a cold start
 * or from the background: the tabs layout mounts the sheet and presents it from the store.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (isAddExpenseLink(path)) {
      openAddExpense();
      return "/";
    }
    return path;
  } catch {
    return "/";
  }
}
