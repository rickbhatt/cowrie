import { useEffect } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/chip";
import { HardPressable } from "@/components/ui/hard-pressable";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SelectCheck } from "@/components/ui/select-mode";
import { Text } from "@/components/ui/text";
import { moveItem } from "@/domain/categories";
import { triggerHaptic } from "@/lib/haptics";
import {
  CLAMPED_SPRING,
  COLLAPSE_MS,
  collapseOut,
  foldOut,
} from "@/lib/motion";
import { moveSlot, orderOfSlots, slotsOf } from "@/lib/sortable";
import { cn } from "@/lib/utils";
import { ICONS, useCategoryColor } from "@/theme";
import type { GoalTab, GoalView, HapticFeedback, SortSlots } from "@/types";

import {
  achievedGoalCaption,
  GOAL_TAB_EMPTY,
  GOALS_EMPTY_DESCRIPTION,
  GOALS_EMPTY_TITLE,
  goalAmount,
  goalCardLabel,
  goalPercent,
  goalStatus,
  goalTargetCaption,
} from "./labels";

/** An active goal's card: fixed, so the cards can sit in drag slots. */
export const GOAL_CARD_HEIGHT = 124;
/** The space between cards (canvas: the column's 14 px gap). */
const GOAL_CARD_GAP = 14;
const SLOT = GOAL_CARD_HEIGHT + GOAL_CARD_GAP;
/** How long a press must last before the card lifts to be dragged. */
const LIFT_AFTER_MS = 350;
/** Achieved rows (and their card) moving into place after a delete, with the fold. */
const SETTLE = LinearTransition.duration(COLLAPSE_MS);

const STATUS_TEXT = {
  success: "text-success",
  warning: "text-warning-strong",
  destructive: "text-destructive",
  brand: "text-brand-strong",
  neutral: "text-muted-foreground",
} as const;

/** The "On Home" chip on the pinned goal's card. */
function PinnedChip() {
  return (
    <View className="flex-row items-center gap-[3px] rounded-full border-[1.5px] border-ink bg-brand-soft px-[7px] py-0.5">
      <DynamicIcon {...ICONS.pin} size={11} className="text-brand-strong" />
      <Text className="text-[11px] font-extrabold text-brand-strong">
        On Home
      </Text>
    </View>
  );
}

/** What a screen reader says for a goal card. */
function goalCardText(view: GoalView): string {
  const { goal, progress, isPinned } = view;
  return goalCardLabel({
    name: goal.name,
    percent: goalPercent(progress.ratio),
    savedPaise: progress.savedPaise,
    targetPaise: progress.targetPaise,
    status: goalStatus(view)?.label ?? null,
    pinned: isPinned,
  });
}

/**
 * An active goal (canvas Goals): tile, name (with "On Home" when pinned) and target date,
 * the percent, a bar in the goal's hue, "₹X of ₹Y" and the status (On track, Behind,
 * "~6 cycles · Apr 2027").
 */
export function GoalCard({
  view,
  onPress,
}: {
  view: GoalView;
  onPress: () => void;
}) {
  const { goal, progress, isPinned } = view;
  const { solid } = useCategoryColor(goal.color);
  const percent = goalPercent(progress.ratio);
  const status = goalStatus(view);
  return (
    <HardPressable
      level="bold"
      accessibilityRole="button"
      accessibilityLabel={goalCardText(view)}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="justify-between rounded-list border-2 border-ink bg-card px-4 py-3.5"
      style={{ height: GOAL_CARD_HEIGHT }}
    >
      <View className="flex-row items-center gap-3">
        <CategoryTile color={goal.color} icon={goal.icon} size="md" />
        <View className="min-w-0 flex-1 gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text
              numberOfLines={1}
              className="shrink text-[15px] font-extrabold"
            >
              {goal.name}
            </Text>
            {isPinned ? <PinnedChip /> : null}
          </View>
          <Text variant="caption" numberOfLines={1}>
            {goalTargetCaption(goal.targetDate)}
          </Text>
        </View>
        <Text className="text-lg font-extrabold tracking-[-0.4px] tabular-nums">
          {percent}
        </Text>
      </View>
      <ProgressBar size="goal" value={progress.ratio ?? 0} fillColor={solid} />
      <View className="flex-row justify-between gap-2.5">
        <Text
          numberOfLines={1}
          className="shrink text-xs font-bold text-muted-foreground tabular-nums"
        >
          <Text className="text-xs font-extrabold text-foreground">
            {goalAmount(progress.savedPaise)}
          </Text>
          {` of ${goalAmount(progress.targetPaise)}`}
        </Text>
        {status ? (
          <Text
            numberOfLines={1}
            className={cn(
              "shrink text-xs font-extrabold",
              STATUS_TEXT[status.tone],
            )}
          >
            {status.label}
          </Text>
        ) : null}
      </View>
    </HardPressable>
  );
}

function SortableGoal({
  view,
  index,
  count,
  slots,
  activeId,
  dragTop,
  onPress,
  onDragStart,
  onDrop,
  onMove,
}: {
  view: GoalView;
  index: number;
  count: number;
  slots: SharedValue<SortSlots>;
  activeId: SharedValue<string | null>;
  dragTop: SharedValue<number>;
  onPress: () => void;
  onDragStart: () => void;
  onDrop: (ids: string[]) => void;
  onMove: (to: number) => void;
}) {
  const { id } = view.goal;
  const startTop = useSharedValue(0);
  const haptic = (feedback: HapticFeedback) => triggerHaptic(feedback);

  const pan = usePanGesture({
    activateAfterLongPress: LIFT_AFTER_MS,
    onActivate: () => {
      "worklet";
      const top = (slots.value[id] ?? index) * SLOT;
      startTop.set(top);
      dragTop.set(top);
      activeId.set(id);
      scheduleOnRN(haptic, "medium");
      scheduleOnRN(onDragStart);
    },
    onUpdate: (event) => {
      "worklet";
      if (activeId.value !== id) return;
      const max = (count - 1) * SLOT;
      const top = Math.min(
        Math.max(startTop.value + event.translationY, 0),
        max,
      );
      dragTop.set(top);
      const slot = Math.round(top / SLOT);
      if (slot !== slots.value[id]) {
        slots.set(moveSlot(slots.value, id, slot));
        scheduleOnRN(haptic, "selection");
      }
    },
    onFinalize: () => {
      "worklet";
      if (activeId.value !== id) return;
      activeId.set(null);
      scheduleOnRN(onDrop, orderOfSlots(slots.value));
    },
  });

  const style = useAnimatedStyle(() => {
    const active = activeId.value === id;
    const slot = slots.value[id] ?? index;
    return {
      top: active ? dragTop.value : withSpring(slot * SLOT, CLAMPED_SPRING),
      zIndex: active ? 10 : 0,
      transform: [{ scale: withSpring(active ? 1.02 : 1, CLAMPED_SPRING) }],
    };
  });

  return (
    <Animated.View
      className="absolute inset-x-0"
      style={[{ height: GOAL_CARD_HEIGHT }, style]}
      exiting={foldOut}
    >
      <GestureDetector gesture={pan}>
        {/* For screen readers the card is one button that also moves up and down. */}
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={goalCardText(view)}
          accessibilityActions={[
            { name: "activate" },
            ...(count > 1
              ? [
                  { name: "increment", label: "Move down" },
                  { name: "decrement", label: "Move up" },
                ]
              : []),
          ]}
          onAccessibilityAction={(event) => {
            const action = event.nativeEvent.actionName;
            if (action === "activate") onPress();
            else if (action === "increment") onMove(index + 1);
            else if (action === "decrement") onMove(index - 1);
          }}
        >
          <GoalCard view={view} onPress={onPress} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

/**
 * The active goals as cards, in their saved order. Long-press a card to lift it (medium
 * haptic), drag it to a new place (a tick each slot it passes), and the order is saved on
 * drop. Screen readers move a card with its up/down actions.
 */
export function SortableGoalCards({
  goals,
  onPress,
  onReorder,
  onDragChange,
}: {
  goals: readonly GoalView[];
  onPress: (view: GoalView) => void;
  /** The ids top to bottom, after a drop or a screen-reader move. */
  onReorder: (ids: string[]) => void;
  /** A drag started or ended (the screen stops scrolling meanwhile). */
  onDragChange?: (dragging: boolean) => void;
}) {
  const ids = goals.map((view) => view.goal.id);
  const idsKey = ids.join(",");
  const slots = useSharedValue<SortSlots>(slotsOf(ids));
  const activeId = useSharedValue<string | null>(null);
  const dragTop = useSharedValue(0);

  // Follow the saved order (after a drop, or any other change to the list).
  useEffect(() => {
    slots.set(slotsOf(idsKey ? idsKey.split(",") : []));
  }, [idsKey, slots]);

  const drop = (order: string[]) => {
    onDragChange?.(false);
    if (order.join(",") !== idsKey) onReorder(order);
  };

  // Springs when a card leaves (marked achieved), so what's below follows the cards up.
  const height = Math.max(0, goals.length * SLOT - GOAL_CARD_GAP);
  const heightStyle = useAnimatedStyle(() => ({
    height: withSpring(height, CLAMPED_SPRING),
  }));

  return (
    <Animated.View style={heightStyle}>
      {goals.map((view, index) => (
        <SortableGoal
          key={view.goal.id}
          view={view}
          index={index}
          count={goals.length}
          slots={slots}
          activeId={activeId}
          dragTop={dragTop}
          onPress={() => onPress(view)}
          onDragStart={() => onDragChange?.(true)}
          onDrop={drop}
          onMove={(to) => {
            if (to < 0 || to >= ids.length) return;
            triggerHaptic("selection");
            onReorder(moveItem(ids, index, to));
          }}
        />
      ))}
    </Animated.View>
  );
}

/**
 * Achieved goals (canvas "Achieved" card): tile, name, what it reached and when, a pill. A
 * tap opens the goal. A long-press starts select mode (medium haptic): every row shows a
 * check circle and a tap selects or unselects it. Deleted rows fold away.
 */
export function AchievedGoals({
  goals,
  selected,
  onPress,
  onToggle,
}: {
  goals: readonly GoalView[];
  /** Selected goal ids; empty when not in select mode. */
  selected: ReadonlySet<string>;
  onPress: (view: GoalView) => void;
  /** Select or unselect the goal (a long-press, or a tap in select mode). */
  onToggle: (view: GoalView) => void;
}) {
  const selecting = selected.size > 0;
  return (
    // The card's 4 px top/bottom padding moves into the first and last rows, so a selected
    // row's tint reaches the card's rounded edge (inner curve: 16 px minus the border). The
    // card and the rows left behind ease into place, so deleted rows fold inside the card
    // instead of being clipped as it shrinks.
    <Animated.View
      layout={SETTLE}
      className="overflow-hidden rounded-list border-[1.5px] border-ink bg-card"
    >
      {goals.map((view, index) => {
        const first = index === 0;
        const last = index === goals.length - 1;
        const isSelected = selected.has(view.goal.id);
        const caption = view.achievedOn
          ? achievedGoalCaption(view.progress.savedPaise, view.achievedOn)
          : undefined;
        return (
          <Animated.View
            key={view.goal.id}
            exiting={collapseOut}
            layout={SETTLE}
            className="overflow-hidden"
          >
            {first ? null : (
              <ListDivider className={selecting ? "ml-[100px]" : "ml-16"} />
            )}
            <ListRow
              title={view.goal.name}
              subtitle={caption}
              leading={
                <>
                  {selecting ? <SelectCheck checked={isSelected} /> : null}
                  <CategoryTile
                    color={view.goal.color}
                    icon={view.goal.icon}
                    size="row"
                  />
                </>
              }
              trailing={<Badge tone="success">Achieved</Badge>}
              accessibilityLabel={
                selecting
                  ? [
                      isSelected ? "Selected" : "Not selected",
                      view.goal.name,
                      caption,
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : undefined
              }
              onPress={() => (selecting ? onToggle(view) : onPress(view))}
              onLongPress={() => {
                triggerHaptic(selecting ? "selection" : "medium");
                onToggle(view);
              }}
              className={cn(
                "min-h-[52px]",
                first && "rounded-t-[14.5px] pt-3.5",
                last && "rounded-b-[14.5px] pb-3.5",
                isSelected && "bg-selected-row",
              )}
            />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

/** A Goals tab with nothing in it: a short title and hint in a card. */
export function GoalTabEmpty({ tab }: { tab: GoalTab }) {
  const { title, hint } = GOAL_TAB_EMPTY[tab];
  return (
    <View className="items-center gap-1.5 rounded-list border-[1.5px] border-ink bg-card px-6 py-8">
      <Text role="heading" className="text-center text-[17px] font-extrabold">
        {title}
      </Text>
      <Text className="text-center text-sm leading-5 text-muted-foreground">
        {hint}
      </Text>
    </View>
  );
}

/**
 * No goals yet (canvas Goals · Empty): a card with a small goal-card drawing, the title, a
 * line on what counts, and Add goal.
 */
export function GoalsEmpty({ onAdd }: { onAdd: () => void }) {
  return (
    <View className="mt-6 items-center gap-3.5 rounded-[20px] border-[1.5px] border-ink bg-card px-7 pt-9 pb-7">
      <View
        className="h-[104px] w-[132px]"
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <View className="absolute top-5 left-1.5 h-[76px] w-[120px] -rotate-[8deg] rounded-[18px] bg-brand-soft" />
        <View className="absolute top-3.5 left-1.5 h-[76px] w-[120px] justify-center gap-2.5 rounded-[18px] border-[1.5px] border-brand-line bg-card px-4">
          <View className="h-2 w-[55%] rounded-full bg-ink" />
          <View className="h-3 overflow-hidden rounded-[6px] border-[1.5px] border-ink bg-track">
            <View className="absolute top-0 bottom-0 left-0 w-[60%] bg-primary" />
          </View>
        </View>
        <View className="absolute -right-1 bottom-0 size-10 items-center justify-center rounded-icon-button border-[1.5px] border-on-accent bg-primary">
          <DynamicIcon {...ICONS.goals} size={20} className="text-on-accent" />
        </View>
      </View>
      <Text
        role="heading"
        className="mt-1.5 text-center text-[22px] font-extrabold tracking-[-0.4px]"
      >
        {GOALS_EMPTY_TITLE}
      </Text>
      <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
        {GOALS_EMPTY_DESCRIPTION}
      </Text>
      <Button size="action" className="mt-2 self-stretch" onPress={onAdd}>
        <DynamicIcon {...ICONS.add} size={20} />
        <Text className="font-bold">Add goal</Text>
      </Button>
    </View>
  );
}
