/*
 * Copy for Settings and its sub-screens, as pure functions so
 * every state is unit-tested.
 */
import { money } from "@/components/home/labels";
import { cycleRepeatLabel } from "@/components/cycles/labels";
import type { ThemePreference } from "@/data";
import type { CycleRepeat } from "@/domain/cycles";
import { formatDateRange, type CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

/** A budget row's value: "₹30,000", or "Not set" without one. */
export function budgetValue(budgetPaise: Paise | null): string {
  return budgetPaise === null ? "Not set" : money(budgetPaise);
}

/** The label over this cycle's rows: "This cycle · 25 Oct – 24 Nov". */
export function thisCycleLabel(cycle: {
  startDate: CalendarDate;
  endDate: CalendarDate;
}): string {
  return `This cycle · ${formatDateRange(cycle.startDate, cycle.endDate)}`;
}

/** The About row's value: "v1.0.0". */
export function versionLabel(version: string | undefined): string {
  return version ? `v${version}` : "";
}

/** The Cycle row's caption: "25 Oct – 24 Nov · Repeats monthly". */
export function cycleRowCaption(
  cycle: { startDate: CalendarDate; endDate: CalendarDate } | undefined,
  repeat: CycleRepeat | undefined,
): string {
  return [
    cycle ? formatDateRange(cycle.startDate, cycle.endDate) : null,
    repeat ? cycleRepeatLabel(repeat) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The Cycle screen's "Repeats" row value: "Monthly", "Every 45 days". */
export function repeatValue(repeat: CycleRepeat): string {
  return repeat.kind === "monthly"
    ? "Monthly"
    : `Every ${repeat.days} ${repeat.days === 1 ? "day" : "days"}`;
}

/** The Income & budget row's caption: "Income ₹46,000 · Budget ₹30,000" (this cycle). */
export function incomeBudgetRowCaption(
  incomePaise: Paise,
  budgetPaise: Paise | null,
): string {
  const budget =
    budgetPaise === null ? "No budget" : `Budget ${money(budgetPaise)}`;
  return `Income ${money(incomePaise)} · ${budget}`;
}

/** The Categories row's caption: "9 categories", "9 categories · 2 hidden". */
export function categoriesRowCaption(total: number, hidden: number): string {
  const count = `${total} ${total === 1 ? "category" : "categories"}`;
  return hidden > 0 ? `${count} · ${hidden} hidden` : count;
}

export const THEME_LABELS = {
  light: "Light",
  dark: "Dark",
  system: "System",
} as const satisfies Record<ThemePreference, string>;

/** "Cycle history" row's value: "5 cycles", "1 cycle". */
export function cycleCountLabel(count: number): string {
  return `${count} ${count === 1 ? "cycle" : "cycles"}`;
}
