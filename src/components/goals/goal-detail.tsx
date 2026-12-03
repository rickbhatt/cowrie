import { View } from "react-native";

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
import { cn } from "@/lib/utils";
import { ICONS, useCategoryColor } from "@/theme";
import type { GoalAmountTone, GoalHistoryRow, GoalView } from "@/types";

import {
  GOAL_HISTORY_HINT,
  goalDetailCaption,
  goalLeftLabel,
  goalPlanLines,
  historyRowLabel,
  pinCaption,
} from "./detail-labels";
import { goalAmount, goalPercent, goalStatus } from "./labels";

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
 * Saved, the percent, a bar in the goal's hue, "of ₹1,50,000" and what's left (or how far
 * past the target it is), then the status (On track, Behind, "~6 cycles · Apr 2027"), what
 * to save per cycle to reach the target date, and the average savings.
 */
export function GoalProgressCard({ view }: { view: GoalView }) {
  const { goal, progress } = view;
  const { solid } = useCategoryColor(goal.color);
  const percent = goalPercent(progress.ratio);
  const saved = goalAmount(progress.savedPaise);
  const left = goalLeftLabel(progress.savedPaise, progress.targetPaise);
  const status = view.achievedOn ? null : goalStatus(view);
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
          <Text className="pb-0.5 text-[30px] leading-[30px] font-extrabold tracking-[-1px] tabular-nums">
            {percent}
          </Text>
        </View>
        <ProgressBar
          size="goalHero"
          value={progress.ratio ?? 0}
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
  // Every row but the running cycle opens something: a sheet, or the goal sheet.
  const chevron = row.kind !== "running";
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
 * "History" with "+ Add money", the note on how cycles count, and the rows: the running
 * cycle, finished cycles and money added or taken out (newest first), the starting amount.
 */
export function GoalHistory({
  rows,
  onAddMoney,
  onPressRow,
}: {
  rows: GoalHistoryRow[];
  onAddMoney: () => void;
  onPressRow: (row: GoalHistoryRow) => void;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between px-1 pt-2">
        <Text role="heading" className="text-lg font-extrabold">
          History
        </Text>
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
      </View>
      <Text className="px-1 text-xs leading-[18px] font-semibold text-muted-foreground">
        {GOAL_HISTORY_HINT}
      </Text>
      {rows.length > 0 ? (
        <Card variant="list" className="mt-1.5">
          {rows.map((row, i) => (
            <View key={row.key}>
              {i > 0 ? <ListDivider className="mr-4" /> : null}
              <HistoryRow
                row={row}
                onPress={
                  row.kind === "running" ? undefined : () => onPressRow(row)
                }
              />
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}
