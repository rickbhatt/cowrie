import { View } from "react-native";

import { StatCard } from "@/components/ui/card";
import { budgetUse } from "@/domain/analytics";
import { summaryMetricLabel } from "@/domain/ledger-view";
import { useTween } from "@/lib/use-tween";
import type { CycleOverview, Paise, SummaryMetric } from "@/types";

import { countingMoney } from "./labels";

/** A stat card whose amount counts up on first load and when switching cycles (canvas). */
function CountingStat({
  label,
  paise,
  countKey,
  valueClassName,
  onPress,
  className,
}: {
  label: string;
  /** Null shows "—". */
  paise: Paise | null;
  countKey: string;
  valueClassName?: string;
  onPress?: () => void;
  className?: string;
}) {
  const shown = useTween(paise ?? 0, { resetKey: countKey });
  return (
    <StatCard
      label={label}
      value={paise === null ? "—" : countingMoney(shown, paise)}
      valueClassName={valueClassName}
      onPress={onPress}
      className={className}
    />
  );
}

/** What's left: green, red once overspent, grey with nothing to measure against. */
function leftClass(paise: Paise | null): string {
  if (paise === null) return "text-subtle";
  return paise < 0 ? "text-destructive" : "text-success";
}

const UNSET = "border-dashed border-border-strong";

/**
 * The cards over Home's hero: Income, Spent and Left so far / Saved, or Budget, Spent and
 * Left of budget with Income off. Income opens the Income list, Budget the Set budget sheet.
 * Nothing when the ledger's view has no cards.
 */
export function SummaryStats({
  metrics,
  overview,
  onIncomePress,
  onBudgetPress,
}: {
  metrics: readonly SummaryMetric[];
  overview: CycleOverview;
  onIncomePress: () => void;
  onBudgetPress: () => void;
}) {
  if (metrics.length === 0) return null;
  const { cycle, summary, expenses } = overview;
  const running = summary.status !== "finished";
  const hasIncome = summary.incomePaise > 0;
  const { leftPaise: leftOfBudget } = budgetUse(
    cycle.budgetPaise,
    summary.spentPaise,
  );

  const card = (metric: SummaryMetric) => {
    const common = {
      label: summaryMetricLabel(metric, summary.status),
      countKey: cycle.id,
    };
    switch (metric) {
      case "income":
        return (
          <CountingStat
            key={metric}
            {...common}
            paise={summary.incomePaise}
            valueClassName={hasIncome ? undefined : "text-subtle"}
            onPress={onIncomePress}
            className={running && !hasIncome ? UNSET : undefined}
          />
        );
      case "budget":
        return (
          <CountingStat
            key={metric}
            {...common}
            paise={cycle.budgetPaise}
            valueClassName={
              cycle.budgetPaise === null ? "text-subtle" : undefined
            }
            onPress={onBudgetPress}
            className={cycle.budgetPaise === null ? UNSET : undefined}
          />
        );
      case "spent":
        return (
          <CountingStat
            key={metric}
            {...common}
            paise={summary.spentPaise}
            valueClassName={expenses.length > 0 ? undefined : "text-subtle"}
          />
        );
      case "left-of-income":
      case "left-of-budget": {
        const paise =
          metric === "left-of-income" ? summary.leftPaise : leftOfBudget;
        return (
          <CountingStat
            key={metric}
            {...common}
            paise={paise}
            valueClassName={leftClass(paise)}
          />
        );
      }
      // A rate, not an amount: Insights only.
      case "savings-rate":
        return null;
    }
  };

  return <View className="flex-row gap-2">{metrics.map(card)}</View>;
}
