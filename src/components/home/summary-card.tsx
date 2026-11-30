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
import { useColorScheme } from "@/theme";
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
  light,
}: {
  overview: CycleOverview;
  onPress?: () => void;
  /** The light-mode restyle; dark keeps the earlier look. */
  light: boolean;
}) {
  const { budget, summary, cycle } = overview;
  const badge = budgetBadge(budget);
  const spent = money(summary.spentPaise);
  const detail =
    cycle.budgetPaise === null
      ? "spent · no budget"
      : `of ${money(cycle.budgetPaise)} budget`;
  // Light, no budget: "Set budget" is a button beside the row, not inside it. Nested, pressing
  // it also pressed the row, whose fade washed the button out.
  const setBudgetButton = light && budget.kind === "none";
  const row = (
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
      className={cn(
        "min-h-8 flex-row items-center gap-2.5 active:opacity-60",
        setBudgetButton && "min-w-0 flex-1",
      )}
    >
      <View className={cn("size-2 shrink-0 rounded-full", DOT[badge.tone])} />
      {/*
       * The pill keeps its full label; the amounts take what's left and wrap to a second line
       * on narrow screens. Not shrink-to-fit: Android ignores minimumFontScale, so a long pill
       * ("Not enough data yet") shrank the amounts until they were unreadable.
       */}
      <Text className="min-w-0 flex-1 text-sm font-bold" numberOfLines={2}>
        {spent}{" "}
        <Text
          className={cn(
            "text-sm",
            light
              ? "font-bold text-hero-foreground"
              : "font-semibold text-foreground",
          )}
        >
          {detail}
        </Text>
      </Text>
      {setBudgetButton ? null : light && budget.kind === "not-enough-data" ? (
        // A status, not a button: the dashed outline and no shadow set it apart.
        <View className="shrink-0 self-center rounded-full border-[1.5px] border-dashed border-ink bg-status-pill px-2.5 py-[5px]">
          <Text
            className="text-xs font-extrabold text-status-pill-foreground"
            numberOfLines={1}
          >
            {badge.label}
          </Text>
        </View>
      ) : (
        <Badge tone={badge.tone} className="shrink-0 self-center">
          {badge.label}
        </Badge>
      )}
    </Pressable>
  );
  if (!setBudgetButton) return row;
  return (
    <View className="min-h-8 flex-row items-center gap-2.5">
      {row}
      {/* A Tertiary button, not a pill: the row's action (same as tapping the row). */}
      <Button
        variant="tertiary"
        size="pill"
        className="shrink-0 self-center"
        disabled={!onPress}
        onPress={() => onPress?.()}
      >
        {badge.label}
      </Button>
    </View>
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
  light,
}: {
  running: boolean;
  suggestedPaise: number | null;
  onAddIncome: (amountPaise?: number) => void;
  light: boolean;
}) {
  const hint = cn(
    "text-[13px]",
    light ? "font-bold text-hero-foreground" : "font-semibold text-foreground",
  );
  // Light: a lilac primary (never yellow on the yellow card) and a tertiary, 48 tall.
  // Dark keeps the yellow primary and the neutral button.
  const primary = light
    ? ({ variant: "primaryOnAccent", size: "hero" } as const)
    : ({
        className: "rounded-button",
        labelClassName: "text-[15px] font-extrabold",
      } as const);
  const other = light
    ? ({ variant: "tertiary", size: "hero" } as const)
    : ({
        variant: "neutral",
        className: "rounded-button",
        labelClassName: "text-[15px] font-extrabold",
      } as const);
  if (!running) {
    return <Text className={hint}>No income was added in this cycle.</Text>;
  }
  return (
    <>
      <Text className={hint}>
        Add this cycle&apos;s income to see how much of it you&apos;re spending.
      </Text>
      {suggestedPaise !== null ? (
        <View className="flex-row gap-2">
          <Button
            {...primary}
            className={cn("className" in primary && primary.className, "flex-1")}
            accessibilityLabel={`Add income of ${money(suggestedPaise)}, same as last cycle`}
            onPress={() => onAddIncome(suggestedPaise)}
          >
            {`Add ${money(suggestedPaise)}`}
          </Button>
          <Button {...other} onPress={() => onAddIncome()}>
            Other amount
          </Button>
        </View>
      ) : (
        <Button {...primary} onPress={() => onAddIncome()}>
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
  // The light-mode restyle: near-black secondary text one weight heavier, lilac/tertiary
  // buttons, the unclipped bar, a 2 px ink divider. Dark keeps the earlier look for now.
  const light = useColorScheme() === "light";
  const muted = light ? "text-hero-foreground" : "text-foreground";
  const detail = cn(light ? "font-bold" : "font-semibold", muted);
  const bar = light ? "hero" : "md";

  return (
    <Card variant="hero" className="gap-3.5">
      <View className="flex-row items-end justify-between">
        <View className="gap-1">
          <Text
            className={cn(
              "text-[13px]",
              light ? "font-extrabold" : "font-bold",
              muted,
            )}
          >
            Spent of income
          </Text>
          <Hero ratio={ratio} countKey={overview.cycle.id} />
        </View>
        {ratio !== null ? (
          <Text className={cn("pb-1.5 text-[13px]", detail)}>
            {finished
              ? `${summary.daysInCycle} days`
              : `Day ${summary.daysElapsed} of ${summary.daysInCycle}`}
          </Text>
        ) : null}
      </View>

      {ratio !== null ? (
        <>
          <ProgressBar
            size={bar}
            value={ratio}
            marker={finished ? undefined : progress.elapsedShare}
            fillClassName={ratio > 1 ? "bg-destructive" : "bg-brand"}
            accessibilityLabel="Share of income spent"
          />
          <View className="flex-row justify-between gap-2">
            <Text className={cn("text-xs tabular-nums", detail)}>
              {money(summary.spentPaise)} of {money(summary.incomePaise)}
            </Text>
            <Text className={cn("text-xs", detail)}>
              {finished
                ? "Cycle finished"
                : `${formatPercent(progress.elapsedShare)} of cycle gone`}
            </Text>
          </View>
        </>
      ) : (
        <>
          <ProgressBar
            size={bar}
            value={0}
            accessibilityLabel="Share of income spent"
          />
          <IncomePrompt
            running={!finished}
            suggestedPaise={overview.suggestedIncomePaise}
            onAddIncome={onAddIncome}
            light={light}
          />
        </>
      )}

      {showBudget ? (
        <>
          <View
            className={light ? "h-0.5 rounded-[1px] bg-ink" : "h-px bg-ink"}
          />
          <BudgetRow
            overview={overview}
            onPress={onBudgetPress}
            light={light}
          />
        </>
      ) : null}
    </Card>
  );
}
