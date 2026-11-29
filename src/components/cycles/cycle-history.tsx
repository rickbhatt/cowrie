import { View } from "react-native";

import { money } from "@/components/home/labels";
import { Card, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { formatPercent } from "@/domain/analytics";
import { formatDateRange } from "@/domain/dates";
import { cn } from "@/lib/utils";
import type { BadgeTone, CycleListItem, HistoryTotals } from "@/types";

import { historyRateBadge, historySavedLabel, savingsTone } from "./labels";

const TONE_TEXT: Record<BadgeTone, string> = {
  success: "text-success",
  warning: "text-warning-strong",
  destructive: "text-destructive-strong",
  brand: "text-brand-strong",
  neutral: "text-muted-foreground",
};

/**
 * The two stats over the list: the savings rate and what was saved, across finished cycles
 * with income. "—" until one has finished with income.
 */
export function HistoryTotalsRow({ totals }: { totals: HistoryTotals }) {
  const rate = totals.savingsRate;
  const empty = totals.cycleCount === 0;
  return (
    <View className="flex-row gap-2">
      <StatCard
        label="Avg savings rate"
        value={rate === null ? "—" : formatPercent(rate)}
        valueClassName={
          rate === null ? TONE_TEXT.neutral : TONE_TEXT[savingsTone(rate)]
        }
        flat
        className="border-[1.5px] px-4"
      />
      <StatCard
        label={historySavedLabel(totals.cycleCount)}
        value={empty ? "—" : money(totals.savedPaise)}
        valueClassName={
          empty
            ? TONE_TEXT.neutral
            : totals.savedPaise < 0
              ? TONE_TEXT.destructive
              : undefined
        }
        flat
        className="border-[1.5px] px-4"
      />
    </View>
  );
}

/**
 * One cycle in the history: its dates, its savings pill, spending as a share of income, and
 * the two amounts. The running cycle is outlined and tagged "In progress".
 */
export function HistoryCycleRow({
  item,
  onPress,
}: {
  item: CycleListItem;
  onPress: () => void;
}) {
  const dates = formatDateRange(item.cycle.startDate, item.cycle.endDate);
  const badge = historyRateBadge(item);
  const spent = money(item.spentPaise);
  const income = money(item.incomePaise);
  const over = item.spentOfIncome !== null && item.spentOfIncome > 1;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${dates}${item.isCurrent ? ", in progress" : ""}. ${badge.label}. Spent ${spent}, income ${income}`}
      className={cn(
        "gap-2.5 rounded-list px-4 py-3.5",
        item.isCurrent ? "border-brand" : "border border-hairline",
      )}
    >
      <View className="flex-row items-center gap-2">
        <Text className="text-[15px] font-extrabold tabular-nums">{dates}</Text>
        {item.isCurrent ? (
          <View className="rounded-full bg-brand-soft px-2 py-[3px]">
            <Text className="text-[11px] font-extrabold text-brand-strong">
              In progress
            </Text>
          </View>
        ) : null}
        <View className="flex-1" />
        <Badge tone={badge.tone} className="self-center">
          {badge.label}
        </Badge>
      </View>
      <ProgressBar
        size="sm"
        value={item.spentOfIncome ?? 0}
        fillClassName={over ? "bg-destructive" : "bg-brand"}
      />
      <View className="flex-row justify-between">
        <Text className="text-xs font-bold text-muted-foreground tabular-nums">
          Spent{" "}
          <Text className="text-xs font-bold text-foreground">{spent}</Text>
        </Text>
        <Text className="text-xs font-bold text-muted-foreground tabular-nums">
          Income{" "}
          <Text className="text-xs font-bold text-foreground">{income}</Text>
        </Text>
      </View>
    </Card>
  );
}
