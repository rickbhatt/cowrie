import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";
import type { CycleInsights, LedgerView } from "@/types";

import { summaryFootnote, summaryItems } from "./labels";
import { TONE_TEXT } from "./section";

/**
 * The figures the ledger's view lists (Income, Spent, Left so far / Saved and Savings rate; or
 * those of the budget; or Spent alone), each with its change against the last cycle, and a line saying what they're compared with, with a "Goals ›" link beside it. A
 * running cycle with no income gets an "Add income" button instead of the link.
 */
export function InsightsSummary({
  insights,
  view,
  onAddIncome,
  onGoalsPress,
}: {
  insights: CycleInsights;
  view: LedgerView;
  onAddIncome: () => void;
  /** Opens Goals; the "Goals ›" link is hidden without it. */
  onGoalsPress?: () => void;
}) {
  const { cycle, summary, previous, progress } = insights;
  const items = summaryItems(
    summary,
    previous,
    progress?.daysLeftWithToday ?? null,
    cycle.budgetPaise,
    view,
  );
  const finished = summary.status === "finished";
  const needsIncome =
    view.tracksIncome && !finished && summary.incomePaise === 0;

  return (
    <Card variant="elevated" className="gap-[18px] p-[18px]">
      <View className="flex-row flex-wrap gap-y-[18px]">
        {items.map((item) => (
          <View
            key={item.label}
            accessible
            accessibilityLabel={[item.label, item.value, item.delta?.text]
              .filter(Boolean)
              .join(", ")}
            className="w-1/2 gap-1 pr-3"
          >
            <Text className="text-[13px] font-bold text-muted-foreground">
              {item.label}
            </Text>
            <Text
              className={cn(
                "text-[26px] font-extrabold tracking-[-0.6px] tabular-nums",
                item.tone === "muted" ? "text-subtle" : TONE_TEXT[item.tone],
              )}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {item.value}
            </Text>
            {item.delta ? (
              <Text
                className={cn(
                  "text-[13px] font-bold tabular-nums",
                  TONE_TEXT[item.delta.tone],
                )}
                numberOfLines={1}
              >
                {item.delta.text}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      <View className="gap-3 border-t border-hairline pt-3">
        <View className="flex-row items-center gap-2">
          {finished ? (
            <Badge
              tone="success"
              className="shrink-0 self-center px-2 py-[3px]"
            >
              Finished
            </Badge>
          ) : null}
          <Text className="min-w-0 flex-1 text-[13px] font-semibold text-muted-foreground">
            {summaryFootnote(summary, previous !== null, view.period)}
          </Text>
          {onGoalsPress && !needsIncome ? (
            <StyledPressableScale
              accessibilityRole="link"
              accessibilityLabel="Goals"
              accessibilityHint="Opens your savings goals"
              hitSlop={8}
              onPress={() => {
                triggerHaptic("light");
                onGoalsPress();
              }}
              className="min-h-8 shrink-0 flex-row items-center gap-0.5"
            >
              <Text className="text-[15px] font-extrabold text-brand-text">
                Goals
              </Text>
              <DynamicIcon
                {...ICONS.chevronRight}
                size={15}
                className="text-brand-text"
              />
            </StyledPressableScale>
          ) : null}
        </View>
        {needsIncome ? (
          <Button
            variant="lilac"
            className="rounded-button"
            labelClassName="text-[15px] font-extrabold"
            onPress={onAddIncome}
          >
            Add income
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
