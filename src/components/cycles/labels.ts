/*
 * Copy for the cycle picker and the cycle history, as pure functions so every state
 * is unit-tested.
 */
import { money } from "@/components/home/labels";
import { formatPercent, formatSpentOfIncome } from "@/domain/analytics";
import type { BadgeTone, CycleRepeat, CycleStatus, Paise } from "@/types";

/** How cycles repeat: "Repeats monthly", "Repeats every 45 days". */
export function cycleRepeatLabel(repeat: CycleRepeat): string {
  return repeat.kind === "monthly"
    ? "Repeats monthly"
    : `Repeats every ${repeat.days} ${repeat.days === 1 ? "day" : "days"}`;
}

/** The picker's subtitle: "Repeats monthly · newest first" ("Newest first" while loading). */
export function cyclePickerSubtitle(repeat: CycleRepeat | undefined): string {
  return repeat ? `${cycleRepeatLabel(repeat)} · newest first` : "Newest first";
}

/**
 * A cycle row's caption: "Spent ₹18,400 · 40% of income", or "· No income" without any. Just
 * "Spent ₹18,400" for a ledger with Income off.
 */
export function cycleSpentCaption(
  spentPaise: Paise,
  spentOfIncome: number | null,
  tracksIncome = true,
): string {
  if (!tracksIncome) return `Spent ${money(spentPaise)}`;
  const share =
    spentOfIncome === null
      ? "No income"
      : `${formatSpentOfIncome(spentOfIncome)} of income`;
  return `Spent ${money(spentPaise)} · ${share}`;
}

/** At or above this savings rate a cycle reads green in the history; below it, amber. */
export const GOOD_SAVINGS_RATE = 0.3;

/** A savings rate's tone: green from 30%, amber below, red when overspent. */
export function savingsTone(rate: number): BadgeTone {
  if (rate < 0) return "destructive";
  return rate >= GOOD_SAVINGS_RATE ? "success" : "warning";
}

/**
 * A history row's pill: "36% saved" for a finished cycle, "60% so far" for the running one,
 * "Overspent ₹1,200" when spending passed the income. Without income there's no rate:
 * "No income" (or "No income yet" while the cycle runs).
 */
export function historyRateBadge(item: {
  status: CycleStatus;
  incomePaise: Paise;
  spentPaise: Paise;
}): { label: string; tone: BadgeTone } {
  const running = item.status !== "finished";
  if (item.incomePaise <= 0) {
    return { label: running ? "No income yet" : "No income", tone: "neutral" };
  }
  const leftPaise = item.incomePaise - item.spentPaise;
  if (leftPaise < 0) {
    return { label: `Overspent ${money(-leftPaise)}`, tone: "destructive" };
  }
  const rate = leftPaise / item.incomePaise;
  return {
    label: `${formatPercent(rate)} ${running ? "so far" : "saved"}`,
    tone: savingsTone(rate),
  };
}

/**
 * The second stat's label: "Saved, 5 cycles", "Saved, 1 cycle", or "Saved" with none; "Spent, 5
 * cycles" with Income off.
 */
export function historyTotalLabel(
  what: "Saved" | "Spent",
  cycleCount: number,
): string {
  if (cycleCount === 0) return what;
  return `${what}, ${cycleCount} ${cycleCount === 1 ? "cycle" : "cycles"}`;
}
