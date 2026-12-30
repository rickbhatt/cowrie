import { formatPercent } from "@/domain/analytics";
import { formatDayMonth, formatRelativeDay } from "@/domain/dates";
import { PAYMENT_METHOD_LABELS } from "@/domain/entries";
import { formatINR } from "@/domain/money";
import type {
  BadgeTone,
  BudgetStatus,
  CalendarDate,
  CycleOverview,
  CycleStatus,
  LedgerView,
  Paise,
  PaymentMethod,
} from "@/types";

/** Header line under the cycle dates: "9 days left", "Last day", "Finished". */
export function daysLeftLabel(
  status: CycleStatus,
  daysLeftWithToday: number,
): string {
  if (status === "finished") return "Finished";
  if (daysLeftWithToday === 1) return "Last day";
  return `${daysLeftWithToday} days left`;
}

/** What the period labels need from an overview. */
type Timing = Pick<CycleOverview, "summary" | "progress"> & {
  cycle: { startDate: CalendarDate };
};

/**
 * Home's header line. With cycles "9 days left"; with Cycles off "Ends in 3 days", "Ends
 * today", "Ended", "Starts 20 Dec" or "No end date".
 */
export function headerSubtitle(
  period: LedgerView["period"],
  { cycle, summary, progress }: Timing,
): string {
  if (period === "cycles") {
    return daysLeftLabel(summary.status, progress?.daysLeftWithToday ?? 0);
  }
  if (summary.status === "upcoming") {
    return `Starts ${formatDayMonth(cycle.startDate)}`;
  }
  if (!progress) return "No end date";
  if (summary.status === "finished") return "Ended";
  const daysToEnd = progress.daysLeftWithToday - 1;
  if (daysToEnd === 0) return "Ends today";
  return daysToEnd === 1 ? "Ends tomorrow" : `Ends in ${daysToEnd} days`;
}

/** Beside the hero figure: "Day 7 of 30", "30 days" once finished, "Day 12" with no end. */
export function heroDayLabel({ summary }: Pick<Timing, "summary">): string {
  const { status, daysElapsed, daysInCycle } = summary;
  if (status === "running") {
    return daysInCycle === null
      ? `Day ${daysElapsed}`
      : `Day ${daysElapsed} of ${daysInCycle}`;
  }
  if (daysInCycle === null) return "";
  return `${daysInCycle} ${daysInCycle === 1 ? "day" : "days"}`;
}

/**
 * Under the hero's bar: how much of the time has gone and where the bar's marker goes.
 * "23% of cycle gone" with cycles, "4 of 7 days gone" (today counted, in both the line and
 * the marker) with Cycles off. No marker once it's over or with no end date.
 */
export function timeGone(
  period: LedgerView["period"],
  { summary, progress }: Pick<Timing, "summary" | "progress">,
): { label: string; marker: number | undefined } {
  const { status, daysElapsed, daysInCycle } = summary;
  if (status === "finished") {
    return {
      label: period === "cycles" ? "Cycle finished" : "Ended",
      marker: undefined,
    };
  }
  if (status === "upcoming") {
    return { label: "Not started yet", marker: undefined };
  }
  if (!progress || daysInCycle === null)
    return { label: "", marker: undefined };
  if (period === "cycles") {
    return {
      label: `${formatPercent(progress.elapsedShare)} of cycle gone`,
      marker: progress.elapsedShare,
    };
  }
  return {
    label: `${daysElapsed} of ${daysInCycle} days gone`,
    marker: daysElapsed / daysInCycle,
  };
}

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
        label: `On track for ${wholeRupees(status.projectedPaise)}`,
        tone: "success",
      };
    case "heading-over":
      return {
        label: `Heading to ${wholeRupees(status.projectedPaise)}`,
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

/** A real amount, exact: "₹18,400", with paise when there are some: "₹18,400.50". */
export function money(paise: Paise): string {
  return formatINR(paise);
}

/** An estimate (an average, a projection), in whole rupees: paise would look too precise. */
export function wholeRupees(paise: Paise): string {
  return formatINR(paise, { decimals: "never" });
}

/**
 * An amount counting up to `targetPaise`: whole rupees on the way, so the decimals don't
 * flicker, then the exact amount once it gets there.
 */
export function countingMoney(shownPaise: number, targetPaise: Paise): string {
  return shownPaise === targetPaise
    ? money(targetPaise)
    : wholeRupees(Math.round(shownPaise));
}
