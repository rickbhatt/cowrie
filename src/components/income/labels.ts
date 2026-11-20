/*
 * Copy for the Income list and the Add / Edit income sheet, as pure functions so every state
 * is unit-tested.
 */
import {
  formatDayMonth,
  formatWeekdayDayMonth,
  type CalendarDate,
} from "@/domain/dates";
import { formatINR, type Paise } from "@/domain/money";

/** What the income copy needs from an income. */
export type ListedIncome = {
  amountPaise: Paise;
  date: CalendarDate;
  note: string | null;
};

/** Income has no type: the note says what it was, or it's just "Income". */
export function incomeTitle(income: Pick<ListedIncome, "note">): string {
  return income.note?.trim() || "Income";
}

/** A row's two lines and amount: "Freelance logo design" over "2 Nov", "+₹4,500". */
export function incomeRowText(income: ListedIncome): {
  title: string;
  subtitle: string;
  amount: string;
} {
  return {
    title: incomeTitle(income),
    subtitle: formatDayMonth(income.date),
    amount: `+${formatINR(income.amountPaise)}`,
  };
}

/** The line over the list: "3 entries", "1 entry". */
export function incomeCountLabel(count: number): string {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

/** The delete confirmation: "Salary · ₹40,000 on Sun, 25 Oct will be removed from this cycle." */
export function deleteIncomeDescription(income: ListedIncome): string {
  return `${incomeTitle(income)} · ${formatINR(income.amountPaise)} on ${formatWeekdayDayMonth(income.date)} will be removed from this cycle.`;
}

/** The ⋯ button's spoken label: "More options for Salary". */
export function incomeMenuLabel(income: Pick<ListedIncome, "note">): string {
  return `More options for ${incomeTitle(income)}`;
}

/** Under "No income added": what to add, or that a finished cycle had none. */
export function emptyIncomeDescription(finished: boolean): string {
  return finished
    ? "No income was added in this cycle. Add it here if it came in and was missed."
    : "Income is the baseline for everything in Insights. Add what came in this cycle, like your salary, freelance work or refunds.";
}

/** The steps of the Add / Edit income sheet (iOS picks the date inline, as a step). */
export type IncomeSheetPane = "entry" | "date";

export function incomeSheetTitle(
  pane: IncomeSheetPane,
  editing: boolean,
): string {
  if (pane === "date") return "Pick a date";
  return editing ? "Edit income" : "Add income";
}
