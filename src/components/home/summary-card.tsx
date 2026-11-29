import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { formatPercent, formatSpentOfIncome } from "@/domain/analytics";
import { triggerHaptic } from "@/lib/haptics";
import { useTween } from "@/lib/use-tween";
import { cn } from "@/lib/utils";
import type { BadgeTone, CycleOverview } from "@/types";

import { budgetBadge, money } from "./labels";

const DOT: Record<BadgeTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  brand: "bg-faint",
  neutral: "bg-faint",
};

/**
 * "40%" with a smaller "%", as on the canvas. It counts up on first load and when the cycle
 * (`countKey`) changes; the screen reader hears the final value.
 */
function Hero({ ratio, countKey }: { ratio: number | null; countKey: string }) {
  const shown = useTween(ratio ?? 0, { resetKey: countKey });
  if (ratio === null) {
    return (
      <Text variant="hero" className="text-border-strong">
        —%
      </Text>
    );
  }
  const label = formatSpentOfIncome(shown);
  return (
    <Text
      variant="hero"
      accessibilityLabel={`${formatSpentOfIncome(ratio)} of income spent`}
    >
      {label.slice(0, -1)}
      <Text className="text-[30px] font-extrabold tracking-[-1px]">%</Text>
    </Text>
  );
}

/** The budget line: dot, "₹18,400 of ₹30,000 budget", status pill. Opens Set budget. */
function BudgetRow({
  overview,
  onPress,
}: {
  overview: CycleOverview;
  onPress?: () => void;
}) {
  const { budget, summary, cycle } = overview;
  const badge = budgetBadge(budget);
  const spent = money(summary.spentPaise);
  const detail =
    cycle.budgetPaise === null
      ? "spent · no budget"
      : `of ${money(cycle.budgetPaise)} budget`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Budget: ${spent} ${detail}. ${badge.label}`}
      accessibilityHint={
        cycle.budgetPaise === null ? "Sets a budget" : "Edits the budget"
      }
      disabled={!onPress}
      onPress={() => {
        triggerHaptic("light");
        onPress?.();
      }}
      hitSlop={{ top: 6, bottom: 6 }}
      className="min-h-8 flex-row items-center gap-2.5 active:opacity-60"
    >
      <View className={cn("size-2 shrink-0 rounded-full", DOT[badge.tone])} />
      {/*
       * The pill keeps its full label; the amounts take what's left and wrap to a second line
       * on narrow screens. Not shrink-to-fit: Android ignores minimumFontScale, so a long pill
       * ("Not enough data yet") shrank the amounts until they were unreadable.
       */}
      <Text className="min-w-0 flex-1 text-sm font-bold" numberOfLines={2}>
        {spent}{" "}
        <Text className="text-sm font-semibold text-foreground">
          {detail}
        </Text>
      </Text>
      <Badge tone={badge.tone} className="shrink-0 self-center">
        {badge.label}
      </Badge>
    </Pressable>
  );
}

/**
 * The card's no-income state, which is also Home's only income prompt: one tap adds last
 * cycle's amount when there is one, otherwise it opens Add income.
 */
function IncomePrompt({
  running,
  suggestedPaise,
  onAddIncome,
}: {
  running: boolean;
  suggestedPaise: number | null;
  onAddIncome: (amountPaise?: number) => void;
}) {
  if (!running) {
    return (
      <Text className="text-[13px] font-semibold text-foreground">
        No income was added in this cycle.
      </Text>
    );
  }
  return (
    <>
      <Text className="text-[13px] font-semibold text-foreground">
        Add this cycle&apos;s income to see how much of it you&apos;re spending.
      </Text>
      {suggestedPaise !== null ? (
        <View className="flex-row gap-2">
          <Button
            className="flex-1 rounded-button"
            labelClassName="text-[15px] font-extrabold"
            accessibilityLabel={`Add income of ${money(suggestedPaise)}, same as last cycle`}
            onPress={() => onAddIncome(suggestedPaise)}
          >
            {`Add ${money(suggestedPaise)}`}
          </Button>
          <Button
            variant="neutral"
            className="rounded-button"
            labelClassName="text-[15px] font-extrabold"
            onPress={() => onAddIncome()}
          >
            Other amount
          </Button>
        </View>
      ) : (
        <Button
          className="rounded-button"
          labelClassName="text-[15px] font-extrabold"
          onPress={() => onAddIncome()}
        >
          Add income
        </Button>
      )}
    </>
  );
}

/**
 * "Spent of income", Home's hero card (yellow with an ink outline in light, card with a yellow
 * outline in dark, 5 px hard shadow): the share of income spent, an outlined bar with the
 * cycle-elapsed marker, and the budget row. Without income it shows "—%" and the income prompt.
 */
export function SummaryCard({
  overview,
  onAddIncome,
  onBudgetPress,
  showBudget = true,
}: {
  overview: CycleOverview;
  /** Opens Add income, pre-filled with `amountPaise` when given. */
  onAddIncome: (amountPaise?: number) => void;
  /** Opens Set budget for this cycle. */
  onBudgetPress?: () => void;
  showBudget?: boolean;
}) {
  const { summary, progress } = overview;
  const ratio = summary.spentOfIncome;
  const finished = summary.status === "finished";

  return (
    <Card variant="hero" className="gap-3.5">
      <View className="flex-row items-end justify-between">
        <View className="gap-1">
          <Text className="text-[13px] font-bold text-foreground">
            Spent of income
          </Text>
          <Hero ratio={ratio} countKey={overview.cycle.id} />
        </View>
        {ratio !== null ? (
          <Text className="pb-1.5 text-[13px] font-semibold text-foreground">
            {finished
              ? `${summary.daysInCycle} days`
              : `Day ${summary.daysElapsed} of ${summary.daysInCycle}`}
          </Text>
        ) : null}
      </View>

      {ratio !== null ? (
        <>
          <ProgressBar
            value={ratio}
            marker={finished ? undefined : progress.elapsedShare}
            fillClassName={ratio > 1 ? "bg-destructive" : "bg-brand"}
            accessibilityLabel="Share of income spent"
          />
          <View className="flex-row justify-between gap-2">
            <Text className="text-xs font-semibold text-foreground tabular-nums">
              {money(summary.spentPaise)} of {money(summary.incomePaise)}
            </Text>
            <Text className="text-xs font-semibold text-foreground">
              {finished
                ? "Cycle finished"
                : `${formatPercent(progress.elapsedShare)} of cycle gone`}
            </Text>
          </View>
        </>
      ) : (
        <>
          <ProgressBar value={0} accessibilityLabel="Share of income spent" />
          <IncomePrompt
            running={!finished}
            suggestedPaise={overview.suggestedIncomePaise}
            onAddIncome={onAddIncome}
          />
        </>
      )}

      {showBudget ? (
        <>
          <View className="h-px bg-ink" />
          <BudgetRow overview={overview} onPress={onBudgetPress} />
        </>
      ) : null}
    </Card>
  );
}
