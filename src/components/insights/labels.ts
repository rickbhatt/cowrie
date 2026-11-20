/*
 * Copy for the Insights screen, as pure functions of the data so every state is unit-tested.
 */
import { money } from "@/components/home/labels";
import {
  formatPercent,
  formatPoints,
  type CycleSummary,
  type MoneyDelta,
} from "@/domain/analytics";
import { formatMonthSpan } from "@/domain/dates";
import { formatINRCompact, type Paise } from "@/domain/money";

/** Colour role of a figure or delta: good, a warning, overspent, plain or secondary. */
export type Tone = "default" | "success" | "warning" | "destructive" | "muted";

export type SummaryItem = {
  label: string;
  value: string;
  tone: Tone;
  /** The line under the value ("▲ 6% vs last"); null when there's nothing to compare. */
  delta: { text: string; tone: Tone } | null;
};

type Range = { startDate: string; endDate: string };

/** What a delta compares with: "vs last" while running, "vs Aug–Sep" once finished. */
export function comparisonLabel(
  summary: Pick<CycleSummary, "status">,
  previous: Range | null,
): string {
  if (summary.status === "finished" && previous) {
    return `vs ${formatMonthSpan(previous.startDate, previous.endDate)}`;
  }
  return "vs last";
}

/**
 * "▲ 6% vs last". `goodWhenUp` sets the tone: income and savings going up are good,
 * spending going up is a warning. No change is neutral.
 */
function deltaLine(
  change: number,
  amount: string,
  vs: string,
  goodWhenUp: boolean,
): { text: string; tone: Tone } {
  if (change === 0) return { text: `No change ${vs}`, tone: "muted" };
  const up = change > 0;
  return {
    text: `${up ? "▲" : "▼"} ${amount} ${vs}`,
    tone: up === goodWhenUp ? "success" : "warning",
  };
}

/** A money delta as a percentage, or as an amount when the earlier figure was zero. */
function moneyDeltaLine(
  delta: MoneyDelta,
  vs: string,
  goodWhenUp: boolean,
  asPercent: boolean,
) {
  const amount =
    asPercent && delta.ratio !== null
      ? formatPercent(Math.abs(delta.ratio))
      : money(Math.abs(delta.changePaise));
  return deltaLine(delta.changePaise, amount, vs, goodWhenUp);
}

/** "9 days to go", "Last day". */
export function daysToGoLabel(daysLeftWithToday: number): string {
  return daysLeftWithToday === 1
    ? "Last day"
    : `${daysLeftWithToday} days to go`;
}

/** The four figures of the summary card: Income, Spent, Left so far / Saved, Savings rate. */
export function summaryItems(
  summary: CycleSummary,
  previous: Range | null,
  daysLeftWithToday: number,
): SummaryItem[] {
  const vs = comparisonLabel(summary, previous);
  const { deltas } = summary;
  const finished = summary.status === "finished";
  const hasIncome = summary.incomePaise > 0;

  const left = summary.leftPaise;
  let leftDelta: SummaryItem["delta"] = null;
  if (!finished) {
    leftDelta = { text: daysToGoLabel(daysLeftWithToday), tone: "muted" };
  } else if (deltas?.left) {
    leftDelta = moneyDeltaLine(deltas.left, vs, true, true);
  }

  return [
    {
      label: "Income",
      value: money(summary.incomePaise),
      tone: hasIncome ? "default" : "muted",
      delta: deltas ? moneyDeltaLine(deltas.income, vs, true, false) : null,
    },
    {
      label: "Spent",
      value: money(summary.spentPaise),
      tone: summary.spentPaise > 0 ? "default" : "muted",
      delta: deltas ? moneyDeltaLine(deltas.spent, vs, false, true) : null,
    },
    {
      label: finished ? "Saved" : "Left so far",
      value: left === null ? "—" : money(left),
      tone: left === null ? "muted" : left < 0 ? "destructive" : "success",
      delta: leftDelta,
    },
    {
      label: "Savings rate",
      value:
        summary.savingsRate === null ? "—" : formatPercent(summary.savingsRate),
      tone: summary.savingsRate === null ? "muted" : "default",
      delta:
        deltas?.savingsRate != null
          ? deltaLine(
              deltas.savingsRate,
              formatPoints(deltas.savingsRate),
              vs,
              true,
            )
          : null,
    },
  ];
}

/** The line under the summary figures. */
export function summaryFootnote(
  summary: CycleSummary,
  hasPrevious: boolean,
): string {
  if (summary.status === "finished") {
    return hasPrevious
      ? "Final figures, compared with the whole previous cycle."
      : "Final figures. There's no earlier cycle to compare with.";
  }
  return hasPrevious
    ? `Running cycle: compared with day ${summary.comparedThroughDay ?? 1} of last cycle.`
    : "Running cycle: there's no earlier cycle to compare with yet.";
}

/** "Avg ₹800 a day so far" while running, "Avg ₹1,000 a day" once finished. */
export function dailyAverageLabel(
  averagePaise: Paise | null,
  finished: boolean,
): string | null {
  if (averagePaise === null) return null;
  return `Avg ${money(averagePaise)} a day${finished ? "" : " so far"}`;
}

/** The trend chart's right-hand labels: "Income ₹46k", "Spent ₹18.4k → ₹27.8k". */
export function trendIncomeLabel(incomePaise: Paise): string {
  return `Income ${formatINRCompact(incomePaise)}`;
}

export function trendSpentLabel(
  spentPaise: Paise,
  projectedPaise: Paise | null,
): string {
  const spent = `Spent ${formatINRCompact(spentPaise)}`;
  return projectedPaise === null
    ? spent
    : `${spent} → ${formatINRCompact(projectedPaise)}`;
}
