import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button, StyledPressableOpacity } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { CategoryTile, IconTile } from "@/components/ui/icon-tile";
import { ListDivider } from "@/components/ui/list-row";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ICONS, useCategoryColor } from "@/theme";
import type {
  CalendarDate,
  GoalAmountTone,
  GoalCelebration,
  GoalHistoryRow,
  GoalView,
} from "@/types";

import {
  GOAL_CLOSED_HISTORY_HINT,
  GOAL_HISTORY_HINT,
  goalDetailCaption,
  goalLeftLabel,
  goalPlanLines,
  historyRowLabel,
  pinCaption,
} from "./detail-labels";
import {
  GOAL_ACHIEVED_HINT,
  GOAL_REACHED_HINT,
  GOAL_REACHED_TITLE,
  goalAchievedTitle,
  goalAmount,
  goalPercent,
  goalStatus,
} from "./labels";

/** Celebration timing (canvas Goals motion): the bar fills, the % pops, the block fades in. */
const POP_DELAY_MS = 250;
const POP_UP_MS = 160;
const REACHED_FADE_DELAY_MS = 450;
const REACHED_FADE_MS = 250;

const AMOUNT_TONE: Record<GoalAmountTone, string> = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  negative: "text-destructive",
};

/** The goal's 52 tile, its name and "Target ₹1,50,000 · by Jun 2027". */
export function GoalHeading({ view }: { view: GoalView }) {
  const { goal } = view;
  return (
    <View className="flex-row items-center gap-3.5">
      <CategoryTile
        color={goal.color}
        icon={goal.icon}
        size="lg"
        className="rounded-[16px]"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          role="heading"
          className="text-[28px] font-extrabold tracking-[-0.6px]"
          numberOfLines={2}
        >
          {goal.name}
        </Text>
        <Text className="text-[15px] font-medium text-muted-foreground">
          {goalDetailCaption(goal.targetPaise, goal.targetDate)}
        </Text>
      </View>
    </View>
  );
}

/**
 * An active goal at or past its target (canvas Goal detail · Target reached): "You've
 * reached it!", what marking it does, and Mark as achieved. Fades in after the celebration.
 */
function ReachedBlock({
  celebrate,
  onMarkAchieved,
}: {
  celebrate: boolean;
  onMarkAchieved: () => void;
}) {
  return (
    <Animated.View
      entering={
        celebrate
          ? FadeIn.delay(REACHED_FADE_DELAY_MS)
              .duration(REACHED_FADE_MS)
              .reduceMotion(ReduceMotion.System)
          : undefined
      }
      className="gap-2.5"
    >
      <View className="flex-row items-center gap-2.5">
        <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-snackbar-success">
          <DynamicIcon {...ICONS.check} size={18} className="text-white" />
        </View>
        <Text role="heading" className="shrink text-base font-extrabold">
          {GOAL_REACHED_TITLE}
        </Text>
      </View>
      <Text className="text-[13px] leading-[19px] font-semibold text-muted-foreground">
        {GOAL_REACHED_HINT}
      </Text>
      <Button size="action" onPress={onMarkAchieved}>
        Mark as achieved
      </Button>
    </Animated.View>
  );
}

/**
 * An achieved goal (canvas Goal detail · Achieved): when it was achieved, that it's closed,
 * and Reopen goal, which makes it active again so money can be added or taken out.
 */
function AchievedBlock({
  achievedOn,
  onReopen,
}: {
  achievedOn: CalendarDate;
  onReopen: () => void;
}) {
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center gap-2.5">
        <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-snackbar-success">
          <DynamicIcon {...ICONS.check} size={18} className="text-white" />
        </View>
        <Text role="heading" className="shrink text-base font-extrabold">
          {goalAchievedTitle(achievedOn)}
        </Text>
      </View>
      <Text className="text-[13px] leading-[19px] font-semibold text-muted-foreground">
        {GOAL_ACHIEVED_HINT}
      </Text>
      <Button variant="tertiary" size="action" onPress={onReopen}>
        Reopen goal
      </Button>
    </View>
  );
}

/** The big percent; pops (1 → 1.15 → 1) once the bar has filled when `celebrate` turns on. */
function PercentLabel({
  percent,
  celebrate,
}: {
  percent: string;
  celebrate: boolean;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!celebrate) return;
    scale.set(
      withDelay(
        POP_DELAY_MS,
        withSequence(
          withTiming(1.15, { duration: POP_UP_MS }),
          withSpring(1, CLAMPED_SPRING),
        ),
      ),
    );
  }, [celebrate, scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    // Grows from its baseline corner, so it stays clear of the card's edge.
    <Animated.View style={[{ transformOrigin: "right bottom" }, style]}>
      <Text className="pb-0.5 text-[30px] leading-[30px] font-extrabold tracking-[-1px] tabular-nums">
        {percent}
      </Text>
    </Animated.View>
  );
}

/**
 * Saved, the percent, a bar in the goal's hue, "of ₹1,50,000" and what's left (or how far
 * past the target it is). Below: for an active goal that has reached its target, the
 * reached block with Mark as achieved; otherwise the status (On track, Behind, "~6 cycles ·
 * Apr 2027"), what to save per cycle to reach the target date, and the average savings.
 * An achieved goal shows when it was achieved and Reopen goal instead.
 * `celebration` plays the reached motion (the target was just reached on this screen).
 */
export function GoalProgressCard({
  view,
  celebration,
  onMarkAchieved,
  onReopen,
}: {
  view: GoalView;
  celebration?: GoalCelebration;
  onMarkAchieved: () => void;
  onReopen: () => void;
}) {
  const waiting = celebration?.phase === "waiting";
  const celebrate = celebration?.phase === "playing";
  const { goal, progress } = view;
  const { solid } = useCategoryColor(goal.color);
  const percent = goalPercent(progress.ratio);
  const saved = goalAmount(progress.savedPaise);
  const left = goalLeftLabel(progress.savedPaise, progress.targetPaise);
  // Held back until the celebration plays, so it appears with the motion.
  const reached = !view.achievedOn && progress.reached && !waiting;
  const status =
    view.achievedOn || (progress.reached && !view.achievedOn)
      ? null
      : goalStatus(view);
  const lines = goalPlanLines(view);
  return (
    <Card variant="elevated" className="gap-3.5">
      <View
        accessible
        accessibilityLabel={`Saved ${saved}, ${percent} of ${goalAmount(progress.targetPaise)}, ${left.label}`}
        className="gap-3.5"
      >
        <View className="flex-row items-end justify-between gap-2.5">
          <View className="min-w-0 shrink gap-1">
            <Text className="text-[13px] font-extrabold text-muted-foreground">
              Saved
            </Text>
            <Text
              className="text-[40px] leading-[40px] font-extrabold tracking-[-1.4px] tabular-nums"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {saved}
            </Text>
          </View>
          <PercentLabel percent={percent} celebrate={celebrate} />
        </View>
        <ProgressBar
          size="goalHero"
          value={waiting ? celebration.heldRatio : (progress.ratio ?? 0)}
          fillColor={solid}
        />
        <View className="flex-row justify-between gap-2.5">
          <Text className="shrink text-xs font-bold text-muted-foreground tabular-nums">
            {`of ${goalAmount(progress.targetPaise)}`}
          </Text>
          <Text
            className={cn(
              "shrink text-right text-xs font-extrabold tabular-nums",
              left.reached ? "text-success" : "text-foreground",
            )}
          >
            {left.label}
          </Text>
        </View>
      </View>
      {view.achievedOn ? (
        <>
          <View className="h-px bg-hairline" />
          <AchievedBlock achievedOn={view.achievedOn} onReopen={onReopen} />
        </>
      ) : null}
      {reached ? (
        <>
          <View className="h-px bg-hairline" />
          <ReachedBlock celebrate={celebrate} onMarkAchieved={onMarkAchieved} />
        </>
      ) : null}
      {status ? (
        <>
          <View className="h-px bg-hairline" />
          <View className="gap-2">
            <Badge tone={status.tone} className="self-start">
              {status.label}
            </Badge>
            {lines.plan ? (
              <Text className="text-[15px] leading-[21px] font-bold">
                {lines.plan}
              </Text>
            ) : null}
            {lines.pace ? (
              <Text className="text-[13px] font-semibold text-muted-foreground">
                {lines.pace}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}
    </Card>
  );
}

/** "Show on Home": pins the goal (one per ledger). Not shown for achieved goals. */
export function PinRow({
  view,
  otherPinnedName,
  onChange,
}: {
  view: GoalView;
  otherPinnedName: string | null;
  onChange: (pinned: boolean) => void;
}) {
  const caption = pinCaption(view.isPinned, otherPinnedName);
  return (
    <View className="min-h-[60px] flex-row items-center gap-3 rounded-list border-[1.5px] border-ink bg-card px-4 py-2.5">
      <IconTile
        glyph={ICONS.pin}
        size="row"
        className="border-[1.5px] border-ink bg-brand-soft"
        iconClassName="text-brand-text"
      />
      <View className="min-w-0 flex-1 gap-px">
        <Text className="text-[15px] font-bold">Show on Home</Text>
        <Text className="text-xs font-semibold text-muted-foreground">
          {caption}
        </Text>
      </View>
      <Switch
        checked={view.isPinned}
        onCheckedChange={onChange}
        accessibilityLabel="Show on Home"
        accessibilityHint={caption}
      />
    </View>
  );
}

/** The small pill after a History title: "In progress", "Edited". */
function RowTag({ label, brand }: { label: string; brand?: boolean }) {
  return (
    <View
      className={cn(
        "rounded-full px-2 py-0.5",
        brand ? "bg-brand-soft" : "bg-raised",
      )}
    >
      <Text
        numberOfLines={1}
        className={cn(
          "text-[11px] font-extrabold",
          brand ? "text-brand-strong" : "text-muted-foreground",
        )}
      >
        {label}
      </Text>
    </View>
  );
}

function HistoryRow({
  row,
  onPress,
}: {
  row: GoalHistoryRow;
  onPress?: () => void;
}) {
  const tag =
    row.kind === "running" ? (
      <RowTag label="In progress" brand />
    ) : row.kind === "cycle" && row.edited ? (
      <RowTag label="Edited" />
    ) : null;
  // A row that opens something (a sheet, or the goal sheet) has a chevron.
  const chevron = onPress !== undefined;
  const content = (
    <>
      <View className="min-w-0 flex-1 gap-0.5">
        {/* The tag goes under the title when both don't fit, so the dates aren't cut off. */}
        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <Text numberOfLines={1} className="shrink text-[15px] font-bold">
            {row.title}
          </Text>
          {tag}
        </View>
        <Text
          numberOfLines={1}
          className="text-xs font-semibold text-muted-foreground"
        >
          {row.meta}
        </Text>
      </View>
      <Text
        className={cn(
          "text-[15px] font-extrabold tabular-nums",
          AMOUNT_TONE[row.tone],
        )}
      >
        {row.amount}
      </Text>
      {chevron ? (
        <DynamicIcon
          {...ICONS.chevronRight}
          size={16}
          className="text-foreground"
        />
      ) : null}
    </>
  );
  const classes = "min-h-14 flex-row items-center gap-3 px-4 py-2.5";
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={historyRowLabel(row)}
        className={classes}
      >
        {content}
      </View>
    );
  }
  return (
    <StyledPressableOpacity
      accessibilityRole="button"
      accessibilityLabel={historyRowLabel(row)}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className={classes}
    >
      {content}
    </StyledPressableOpacity>
  );
}

/**
 * "History" with "− Take out" (only once something is saved) and "+ Add money", the note on
 * how cycles count, and the rows: the running cycle, finished cycles and money added or
 * taken out (newest first), the starting amount. A `closed` (achieved) goal's History is
 * read-only: no buttons, and the rows don't open anything.
 */
export function GoalHistory({
  rows,
  closed,
  canTakeOut,
  onAddMoney,
  onTakeOut,
  onPressRow,
}: {
  rows: GoalHistoryRow[];
  closed: boolean;
  canTakeOut: boolean;
  onAddMoney: () => void;
  onTakeOut: () => void;
  onPressRow: (row: GoalHistoryRow) => void;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between px-1 pt-2">
        <Text role="heading" className="text-lg font-extrabold">
          History
        </Text>
        {closed ? null : (
          <View className="shrink flex-row items-center gap-2">
            {/* A secondary-level button: lilac, 2 px ink outline, hard shadow. */}
            <Button
              variant="lilac"
              size="sm"
              className="shrink-0 flex-row items-center gap-1 rounded-xl pr-3.5 pl-2.5"
              labelClassName="text-sm font-extrabold"
              onPress={onAddMoney}
            >
              <DynamicIcon {...ICONS.add} size={18} />
              <Text numberOfLines={1}>Add money</Text>
            </Button>

            {canTakeOut ? (
              /* A tertiary-level button: card fill, 1.5 px ink outline, small shadow. */
              <Button
                variant="tertiary"
                size="sm"
                className="shrink-0 flex-row items-center gap-1 rounded-xl pr-3.5 pl-2.5"
                labelClassName="text-sm font-extrabold"
                onPress={onTakeOut}
              >
                <DynamicIcon {...ICONS.remove} size={18} />
                <Text numberOfLines={1}>Take out</Text>
              </Button>
            ) : null}
          </View>
        )}
      </View>
      <Text className="px-1 text-xs leading-[18px] font-semibold text-muted-foreground">
        {closed ? GOAL_CLOSED_HISTORY_HINT : GOAL_HISTORY_HINT}
      </Text>
      {rows.length > 0 ? (
        <Card variant="list" className="mt-1.5">
          {rows.map((row, i) => (
            <View key={row.key}>
              {i > 0 ? <ListDivider className="mr-4" /> : null}
              <HistoryRow
                row={row}
                onPress={
                  closed || row.kind === "running"
                    ? undefined
                    : () => onPressRow(row)
                }
              />
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}
