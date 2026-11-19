/*
 * Copy for the Home screen, as pure functions of the data so every state is unit-tested.
 */
import type { BudgetStatus, CycleStatus } from "@/domain/analytics";
import { formatRelativeDay, type CalendarDate } from "@/domain/dates";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/domain/entries";
import { formatINR } from "@/domain/money";

/** Header line under the cycle dates: "9 days left", "Last day", "Finished". */
export function daysLeftLabel(
  status: CycleStatus,
  daysLeftWithToday: number,
): string {
  if (status === "finished") return "Finished";
  if (daysLeftWithToday === 1) return "Last day";
  return `${daysLeftWithToday} days left`;
}

/** The third stat card: what's left of the income, final once the cycle is over. */
export function leftLabel(status: CycleStatus): string {
  return status === "finished" ? "Saved" : "Left so far";
}

export type BadgeTone =
  "success" | "warning" | "destructive" | "brand" | "neutral";

/** The budget row's pill, and the tone of it and its dot. */
export function budgetBadge(status: BudgetStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status.kind) {
    case "none":
      return { label: "Set budget", tone: "brand" };
    case "over":
      return {
        label: `Over by ${money(status.overPaise)}`,
        tone: "destructive",
      };
    case "not-enough-data":
      return { label: "Not enough data yet", tone: "neutral" };
    case "on-track":
      return {
        label: `On track for ${money(status.projectedPaise)}`,
        tone: "success",
      };
    case "heading-over":
      return {
        label: `Heading to ${money(status.projectedPaise)}`,
        tone: "warning",
      };
    case "under":
      return { label: `Under by ${money(status.underPaise)}`, tone: "success" };
  }
}

/** An expense row's caption: "Today · UPI", "14 Nov · Card". */
export function expenseMeta(
  date: CalendarDate,
  today: CalendarDate,
  paymentMethod: string,
): string {
  const method =
    PAYMENT_METHOD_LABELS[paymentMethod as PaymentMethod] ?? paymentMethod;
  return `${formatRelativeDay(date, today)} · ${method}`;
}

/** Whole rupees, as the summary shows them: ₹18,400. */
export function money(paise: number): string {
  return formatINR(paise, { decimals: "never" });
}
