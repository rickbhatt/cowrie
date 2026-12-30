import { money } from "@/components/home/labels";
import { formatPercent } from "@/domain/analytics";
import type { BadgeTone, MoneyDelta } from "@/types";

/** "14 expenses this cycle", "No expenses this cycle"; with Cycles off just "14 expenses". */
export function categoryCountLabel(count: number, usesCycles = true): string {
  const when = usesCycles ? " this cycle" : "";
  if (count === 0) return `No expenses${when}`;
  return `${count} ${count === 1 ? "expense" : "expenses"}${when}`;
}

/**
 * The line under the amount: "18% of spending · 7% of income". Without income the second
 * half reads "no income yet"; a cycle with no spending at all has nothing to share. A ledger
 * with Income off has only the first half.
 */
export function categoryShareLine(
  shareOfSpending: number | null,
  shareOfIncome: number | null,
  {
    usesCycles = true,
    tracksIncome = true,
  }: { usesCycles?: boolean; tracksIncome?: boolean } = {},
): string {
  const spending =
    shareOfSpending === null
      ? usesCycles
        ? "Nothing spent this cycle"
        : "Nothing spent yet"
      : `${formatPercent(shareOfSpending)} of spending`;
  if (!tracksIncome) return spending;
  const income =
    shareOfIncome === null
      ? "no income yet"
      : `${formatPercent(shareOfIncome)} of income`;
  return `${spending} · ${income}`;
}

/**
 * The pill beside the amount: "▼ 12% vs last" (green: less spent), "▲ 8% vs last" (amber).
 * As an amount when the previous cycle had nothing in the category. Null with no previous
 * cycle.
 */
export function categoryDeltaBadge(
  delta: MoneyDelta | null,
  vs: string,
): { label: string; tone: BadgeTone } | null {
  if (!delta) return null;
  if (delta.changePaise === 0) {
    return { label: `No change ${vs}`, tone: "neutral" };
  }
  const up = delta.changePaise > 0;
  const amount =
    delta.ratio !== null
      ? formatPercent(Math.abs(delta.ratio))
      : money(Math.abs(delta.changePaise));
  return {
    label: `${up ? "▲" : "▼"} ${amount} ${vs}`,
    tone: up ? "warning" : "success",
  };
}

/** The trend bars' heights in px, scaled so the tallest is `height`; a zero gets a stub. */
export function trendBarHeights(
  amounts: readonly number[],
  height: number,
  stub = 4,
): number[] {
  const max = Math.max(0, ...amounts);
  return amounts.map((amount) =>
    max > 0 && amount > 0
      ? Math.max(stub, Math.round((amount / max) * height * 10) / 10)
      : stub,
  );
}
