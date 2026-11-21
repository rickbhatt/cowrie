/** The deep link path (`wallettrace://add-expense`) that opens the Add expense sheet. */
export const ADD_EXPENSE_PATH = "add-expense";

/**
 * Whether an incoming link asks for the Add expense sheet (the Android app shortcut sends
 * `wallettrace://add-expense`). Expo Router may hand over the full URL or only its path, so
 * both are accepted; a query or fragment is ignored.
 */
export function isAddExpenseLink(link: string): boolean {
  const path = link
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .replace(/[?#].*$/, "")
    .replace(/^\/+|\/+$/g, "");
  return path === ADD_EXPENSE_PATH;
}
