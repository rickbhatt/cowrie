/*
 * Copy for the cycle picker (and later the cycle history), as pure functions so every state
 * is unit-tested.
 */
import { money } from "@/components/home/labels";
import { formatPercent } from "@/domain/analytics";
import { formatOrdinalDay } from "@/domain/dates";
import type { Paise } from "@/domain/money";

/** The picker's subtitle: "Starts on the 25th · newest first". */
export function cyclePickerSubtitle(cycleStartDay: number): string {
  return `Starts on the ${formatOrdinalDay(cycleStartDay)} · newest first`;
}

/** A cycle row's caption: "Spent ₹18,400 · 40% of income", or "· No income" without any. */
export function cycleSpentCaption(
  spentPaise: Paise,
  spentOfIncome: number | null,
): string {
  const share =
    spentOfIncome === null
      ? "No income"
      : `${formatPercent(spentOfIncome)} of income`;
  return `Spent ${money(spentPaise)} · ${share}`;
}
