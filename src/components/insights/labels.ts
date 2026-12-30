/*
 * Copy for the Insights screen, as pure functions of the data so every state is unit-tested.
 */
import { money, wholeRupees } from "@/components/home/labels";
import { budgetUse, formatPercent, formatPoints } from "@/domain/analytics";
import { formatMonthSpan } from "@/domain/dates";
import { ledgerView, summaryMetricLabel } from "@/domain/ledger-view";
import { formatINRCompact } from "@/domain/money";
import type {
  CycleSummary,
  LedgerView,
  MoneyDelta,
  Paise,
  SummaryItem,
  SummaryMetric,
  Tone,
} from "@/types";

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
 * spending going up is bad. No change is a neutral "No change" (no "vs …": it has to fit
 * half the card, and the footnote says what's compared).
 */
function deltaLine(
  change: number,
  amount: string,
  vs: string,
  goodWhenUp: boolean,
): { text: string; tone: Tone } {
  if (change === 0) return { text: "No change", tone: "muted" };
  const up = change > 0;
  return {
    text: `${up ? "▲" : "▼"} ${amount} ${vs}`,
    tone: up === goodWhenUp ? "success" : "bad",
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

/** The view of a ledger with everything on (Personal, unless its switches were changed). */
const FULL_VIEW = ledgerView({
  usesCycles: true,
  tracksIncome: true,
  tracksBudget: true,
  hasEndDate: true,
});

/**
 * The summary card's figures, as the ledger's view lists them: Income, Spent, Left so far /
 * Saved and Savings rate; or Budget, Spent and Left of budget; or Spent alone.
 * Income and Spent compare with last cycle only when they're above ₹0 (no "▼ 100% vs last"
 * for a cycle with nothing in it yet). `daysLeftWithToday` is null with no end date.
 */
export function summaryItems(
  summary: CycleSummary,
  previous: Range | null,
  daysLeftWithToday: number | null,
  budgetPaise: Paise | null = null,
  view: LedgerView = FULL_VIEW,
): SummaryItem[] {
  const vs = comparisonLabel(summary, previous);
  const deltas = view.insights.showsDeltas ? summary.deltas : null;
  const finished = summary.status === "finished";
  const hasIncome = summary.incomePaise > 0;
  const daysToGo: SummaryItem["delta"] =
    summary.status === "running" && daysLeftWithToday !== null
      ? { text: daysToGoLabel(daysLeftWithToday), tone: "muted" }
      : null;

  const leftItem = (
    left: Paise | null,
    delta: SummaryItem["delta"],
  ): Omit<SummaryItem, "label"> => ({
    value: left === null ? "—" : money(left),
    tone: left === null ? "muted" : left < 0 ? "destructive" : "success",
    delta,
  });

  const item = (metric: SummaryMetric): Omit<SummaryItem, "label"> => {
    switch (metric) {
      case "income":
        return {
          value: money(summary.incomePaise),
          tone: hasIncome ? "default" : "muted",
          delta:
            deltas && hasIncome
              ? moneyDeltaLine(deltas.income, vs, true, false)
              : null,
        };
      case "budget":
        return {
          value: budgetPaise === null ? "—" : money(budgetPaise),
          tone: budgetPaise === null ? "muted" : "default",
          delta: null,
        };
      case "spent":
        return {
          value: money(summary.spentPaise),
          tone: summary.spentPaise > 0 ? "default" : "muted",
          delta:
            deltas && summary.spentPaise > 0
              ? moneyDeltaLine(deltas.spent, vs, false, true)
              : null,
        };
      case "left-of-income":
        return leftItem(
          summary.leftPaise,
          finished && deltas?.left
            ? moneyDeltaLine(deltas.left, vs, true, true)
            : daysToGo,
        );
      case "left-of-budget":
        return leftItem(
          budgetUse(budgetPaise, summary.spentPaise).leftPaise,
          daysToGo,
        );
      case "savings-rate":
        return {
          value:
            summary.savingsRate === null
              ? "—"
              : formatPercent(summary.savingsRate),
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
        };
    }
  };

  return view.insights.summary.map((metric) => ({
    label: summaryMetricLabel(metric, summary.status),
    ...item(metric),
  }));
}

/** The line under the summary figures. With Cycles off there's nothing to compare with. */
export function summaryFootnote(
  summary: Pick<CycleSummary, "status">,
  hasPrevious: boolean,
  period: LedgerView["period"] = "cycles",
): string {
  if (period !== "cycles") {
    if (summary.status === "upcoming") return "Hasn't started yet.";
    return summary.status === "finished" ? "Final figures." : "Figures so far.";
  }
  if (summary.status === "finished") {
    return hasPrevious
      ? "Final figures, compared with the whole previous cycle."
      : "Final figures. There's no earlier cycle to compare with.";
  }
  return hasPrevious
    ? "Running cycle: compared with last cycle's totals."
    : "Running cycle: there's no earlier cycle to compare with yet.";
}

/** Under Daily spending when it shows only a long period's latest days. */
export function latestDaysLabel(lastDays: number | null): string | null {
  return lastDays === null ? null : `Last ${lastDays} days`;
}

/** "Avg ₹800 a day so far" while running, "Avg ₹1,000 a day" once finished. */
export function dailyAverageLabel(
  averagePaise: Paise | null,
  finished: boolean,
): string | null {
  if (averagePaise === null) return null;
  return `Avg ${wholeRupees(averagePaise)} a day${finished ? "" : " so far"}`;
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
