import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { IncomeSheet } from "@/components/income/income-sheet";

/**
 * The Add / Edit expense and income sheets, driven by `useEntrySheetStore` so the tab bar's
 * centre "+" (and later deep links) can open them from any tab. Mounted once by the tabs
 * layout; they also present over stack screens pushed above the tabs (Income).
 */
export function EntrySheets() {
  return (
    <>
      <ExpenseSheet />
      <IncomeSheet />
    </>
  );
}
