import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { budgetUse, formatSpentOfIncome } from "@/domain/analytics";
import { homeHeroLabel } from "@/domain/ledger-view";
import { triggerHaptic } from "@/lib/haptics";
import { useTween } from "@/lib/use-tween";
import { cn } from "@/lib/utils";
import { useColorScheme } from "@/theme";
import type { BadgeTone, CycleOverview, LedgerView, Paise } from "@/types";

import {
  budgetBadge,
  countingMoney,
  heroDayLabel,
  money,
  timeGone,
} from "./labels";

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
function Hero({
  ratio,
  of,
  countKey,
}: {
  ratio: number | null;
  /** What it's a share of. */
  of: "income" | "budget";
  countKey: string;
}) {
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
      accessibilityLabel={`${formatSpentOfIncome(ratio)} of ${of} spent`}
    >
      {label.slice(0, -1)}
      <Text className="text-[30px] font-extrabold tracking-[-1px]">%</Text>
    </Text>
  );
}

/** The total alone, for a ledger with Income and Budget off. It counts up like `Hero`. */
function TotalHero({
  totalPaise,
  countKey,
}: {
  totalPaise: Paise;
  countKey: string;
}) {
  const shown = useTween(totalPaise, { resetKey: countKey });
  return (
    <Text
      variant="hero"
      accessibilityLabel={`${money(totalPaise)} spent`}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {countingMoney(shown, totalPaise)}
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

/** The hero card's hint text. */
const hintClass = (light: boolean) =>
  cn(
    "text-[13px]",
    light ? "font-bold text-hero-foreground" : "font-semibold text-foreground",
  );

/**
 * The hero card's main button. Light: a lilac primary (never yellow on the yellow card), 48
 * tall. Dark keeps the yellow primary.
 */
const heroPrimary = (light: boolean) =>
  light
    ? ({ variant: "primaryOnAccent", size: "hero" } as const)
    : ({
        className: "rounded-button",
        labelClassName: "text-[15px] font-extrabold",
      } as const);

/** The "Spent of budget" hero with no budget set: what it's for and a Set budget button. */
function BudgetPrompt({
  onSetBudget,
  light,
}: {
  onSetBudget?: () => void;
  light: boolean;
}) {
  return (
    <>
      <Text className={hintClass(light)}>
        Set a budget to see how much of it you&apos;re spending.
      </Text>
      <Button
        {...heroPrimary(light)}
        disabled={!onSetBudget}
        onPress={() => onSetBudget?.()}
      >
        Set budget
      </Button>
    </>
  );
}

/**
 * The card's no-income state, which is also Home's only income prompt: one tap adds last
 * cycle's amount when there is one, otherwise it opens Add income.
 */
function IncomePrompt({
  running,
  cycles,
  suggestedPaise,
  onAddIncome,
  light,
}: {
  running: boolean;
  /** The ledger repeats cycles (the copy says "this cycle"). */
  cycles: boolean;
  suggestedPaise: number | null;
  onAddIncome: (amountPaise?: number) => void;
  light: boolean;
}) {
  const hint = hintClass(light);
  const primary = heroPrimary(light);
  // Light: a tertiary beside the primary. Dark keeps the neutral button.
  const other = light
    ? ({ variant: "tertiary", size: "hero" } as const)
    : ({
        variant: "neutral",
        className: "rounded-button",
        labelClassName: "text-[15px] font-extrabold",
      } as const);
  if (!running) {
    return (
      <Text className={hint}>
        {cycles ? "No income was added in this cycle." : "No income was added."}
      </Text>
    );
  }
  return (
    <>
      <Text className={hint}>
        {cycles ? "Add this cycle's income" : "Add income"} to see how much of it
        you&apos;re spending.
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
 * Home's hero card (yellow with an ink outline in light, card with a yellow outline in dark,
 * 5 px hard shadow). The ledger's view picks the figure:
 *
 * - "Spent of income": the share of income spent, an outlined bar with the time marker, and
 *   the budget row. Without income it shows "—%" and the income prompt.
 * - "Spent of budget" (Income off): the same against the budget, or a Set budget button.
 * - "Total spent" (Income and Budget off): the amount alone.
 */
export function SummaryCard({
  overview,
  view,
  onAddIncome,
  onBudgetPress,
  showBudget = true,
}: {
  overview: CycleOverview;
  view: LedgerView;
  /** Opens Add income, pre-filled with `amountPaise` when given. */
  onAddIncome: (amountPaise?: number) => void;
  /** Opens Set budget for this cycle. */
  onBudgetPress?: () => void;
  /** The budget row, when the ledger's view has one. */
  showBudget?: boolean;
}) {
  const { summary, cycle } = overview;
  const { hero } = view.home;
  const ofBudget = hero === "spent-of-budget";
  const ratio = ofBudget
    ? budgetUse(cycle.budgetPaise, summary.spentPaise).spentOfBudget
    : summary.spentOfIncome;
  const basePaise = ofBudget ? (cycle.budgetPaise ?? 0) : summary.incomePaise;
  const barLabel = ofBudget ? "Share of budget spent" : "Share of income spent";
  const time = timeGone(view.period, overview);
  const finished = summary.status === "finished";
  // The light-mode restyle: near-black secondary text one weight heavier, lilac/tertiary
  // buttons, the unclipped bar, a 2 px ink divider. Dark keeps the earlier look for now.
  const light = useColorScheme() === "light";
  const muted = light ? "text-hero-foreground" : "text-foreground";
  const detail = cn(light ? "font-bold" : "font-semibold", muted);
  const bar = light ? "hero" : "md";

  const label = (
    <Text
      className={cn(
        "text-[13px]",
        light ? "font-extrabold" : "font-bold",
        muted,
      )}
    >
      {homeHeroLabel(hero)}
    </Text>
  );
  const day = (
    <Text className={cn("shrink-0 pb-1.5 text-[13px]", detail)}>
      {heroDayLabel(overview)}
    </Text>
  );

  if (hero === "total-spent") {
    return (
      <Card variant="hero" className="flex-row items-end justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          {label}
          <TotalHero totalPaise={summary.spentPaise} countKey={cycle.id} />
        </View>
        {day}
      </Card>
    );
  }

  return (
    <Card variant="hero" className="gap-3.5">
      <View className="flex-row items-end justify-between">
        <View className="gap-1">
          {label}
          <Hero
            ratio={ratio}
            of={ofBudget ? "budget" : "income"}
            countKey={cycle.id}
          />
        </View>
        {ratio !== null ? day : null}
      </View>

      {ratio !== null ? (
        <>
          <ProgressBar
            size={bar}
            value={ratio}
            marker={time.marker}
            fillClassName={ratio > 1 ? "bg-destructive" : "bg-brand"}
            accessibilityLabel={barLabel}
          />
          <View className="flex-row justify-between gap-2">
            <Text className={cn("min-w-0 shrink text-xs tabular-nums", detail)}>
              {money(summary.spentPaise)} of {money(basePaise)}
            </Text>
            <Text className={cn("shrink-0 text-xs", detail)}>{time.label}</Text>
          </View>
        </>
      ) : (
        <>
          <ProgressBar
            size={bar}
            value={0}
            accessibilityLabel={barLabel}
          />
          {ofBudget ? (
            <BudgetPrompt onSetBudget={onBudgetPress} light={light} />
          ) : (
            <IncomePrompt
              running={!finished}
              cycles={view.period === "cycles"}
              suggestedPaise={overview.suggestedIncomePaise}
              onAddIncome={onAddIncome}
              light={light}
            />
          )}
        </>
      )}

      {showBudget && view.home.showsBudgetRow ? (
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
