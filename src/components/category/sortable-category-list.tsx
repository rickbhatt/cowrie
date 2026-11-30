import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { DynamicIcon } from "@/components/dynamic-icon";
import { CategoryTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import { moveItem } from "@/domain/categories";
import { triggerHaptic } from "@/lib/haptics";
import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";
import type { Category, HapticFeedback } from "@/types";

import { categoryRowCaption } from "./manage-labels";

/** Canvas row: 8 px above and below a 36 px tile. Every row is this tall, so a slot = index. */
export const CATEGORY_ROW_HEIGHT = 52;

/** The `list` Card's vertical padding (`py-1`) around the rows. */
const CARD_PADDING_Y = 4;

type Positions = Record<string, number>;

function positionsOf(ids: readonly string[]): Positions {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

/**
 * Moves `id` to slot `to` in `positions`, shifting the rows between up or down by one.
 * Worklet twin of `moveItem` over a slot map.
 */
function moveSlot(positions: Positions, id: string, to: number): Positions {
  "worklet";
  const from = positions[id];
  const next: Positions = {};
  for (const key of Object.keys(positions)) {
    const slot = positions[key];
    if (key === id) next[key] = to;
    else if (from < to && slot > from && slot <= to) next[key] = slot - 1;
    else if (from > to && slot < from && slot >= to) next[key] = slot + 1;
    else next[key] = slot;
  }
  return next;
}

function orderOf(positions: Positions): string[] {
  "worklet";
  return Object.keys(positions).sort((a, b) => positions[a] - positions[b]);
}

function SortableRow({
  category,
  index,
  count,
  positions,
  activeId,
  dragTop,
  selected,
  onPress,
  onDragStart,
  onDrop,
  onMove,
}: {
  category: Category;
  index: number;
  count: number;
  positions: SharedValue<Positions>;
  activeId: SharedValue<string | null>;
  dragTop: SharedValue<number>;
  selected: boolean;
  onPress: () => void;
  onDragStart: () => void;
  onDrop: (ids: string[]) => void;
  /** Screen readers: move this row one slot up or down. */
  onMove: (to: number) => void;
}) {
  const { id } = category;
  const first = index === 0;
  const last = index === count - 1;
  const startTop = useSharedValue(0);
  const haptic = (feedback: HapticFeedback) => triggerHaptic(feedback);

  const pan = usePanGesture({
    minDistance: 0,
    onActivate: () => {
      "worklet";
      const top = (positions.value[id] ?? index) * CATEGORY_ROW_HEIGHT;
      startTop.set(top);
      dragTop.set(top);
      activeId.set(id);
      scheduleOnRN(haptic, "medium");
      scheduleOnRN(onDragStart);
    },
    onUpdate: (event) => {
      "worklet";
      const max = (count - 1) * CATEGORY_ROW_HEIGHT;
      const top = Math.min(
        Math.max(startTop.value + event.translationY, 0),
        max,
      );
      dragTop.set(top);
      const slot = Math.round(top / CATEGORY_ROW_HEIGHT);
      if (slot !== positions.value[id]) {
        positions.set(moveSlot(positions.value, id, slot));
        scheduleOnRN(haptic, "selection");
      }
    },
    onFinalize: () => {
      "worklet";
      if (activeId.value !== id) return;
      activeId.set(null);
      scheduleOnRN(onDrop, orderOf(positions.value));
    },
  });

  const rowStyle = useAnimatedStyle(() => {
    const active = activeId.value === id;
    const slot = positions.value[id] ?? index;
    return {
      top: active
        ? dragTop.value
        : withSpring(slot * CATEGORY_ROW_HEIGHT, CLAMPED_SPRING),
      zIndex: active ? 10 : 0,
      transform: [{ scale: withSpring(active ? 1.02 : 1, CLAMPED_SPRING) }],
      opacity: withSpring(active ? 0.96 : 1, CLAMPED_SPRING),
    };
  });

  return (
    <Animated.View
      className="absolute inset-x-0"
      style={[{ height: CATEGORY_ROW_HEIGHT }, rowStyle]}
    >
      {/* The list card's 4 px top/bottom padding sits outside the rows, so the selected tint
          reaches past the first and last rows to the card's rounded edge. Its corners follow
          the card's inner curve: `rounded-list` (16 px) minus the 1.5 px border. */}
      {selected ? (
        <View
          pointerEvents="none"
          className={cn(
            "absolute inset-x-0 bg-brand-soft",
            first && "rounded-t-[14.5px]",
            last && "rounded-b-[14.5px]",
          )}
          style={{
            top: first ? -CARD_PADDING_Y : 0,
            bottom: last ? -CARD_PADDING_Y : 0,
          }}
        />
      ) : null}
      <View
        className={cn("h-full flex-row items-center", !selected && "bg-card")}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${category.name}`}
          accessibilityHint={category.isHidden ? "Hidden" : undefined}
          onPress={() => {
            triggerHaptic("light");
            onPress();
          }}
          className="h-full flex-1 flex-row items-center gap-3 pl-4 active:opacity-70"
        >
          <CategoryTile
            color={category.color}
            icon={category.icon}
            size="row"
          />
          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className={cn(
                "text-[15px] font-bold",
                category.isHidden && "text-muted-foreground",
              )}
            >
              {category.name}
            </Text>
            {category.isHidden ? (
              <Text variant="caption" numberOfLines={1}>
                {categoryRowCaption(true)}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <GestureDetector gesture={pan}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`Reorder ${category.name}`}
            accessibilityActions={[
              { name: "increment", label: "Move down" },
              { name: "decrement", label: "Move up" },
            ]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === "increment") {
                onMove(index + 1);
              } else if (event.nativeEvent.actionName === "decrement") {
                onMove(index - 1);
              }
            }}
            className="mr-3 ml-1 size-9 items-center justify-center"
          >
            <DynamicIcon {...ICONS.drag} size={20} className="text-foreground" />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}

/**
 * Manage categories' list: every category in display order. Tap a row to edit it; drag its
 * grip to move it (medium haptic on pick-up, a tick each slot it passes), and the new order
 * is saved on drop. Screen readers move rows with the grip's up/down actions.
 *
 * Rows are absolutely positioned in fixed 52 px slots, so the dragged row follows the finger
 * while the others spring into their new slots.
 */
export function SortableCategoryList({
  categories,
  selectedId,
  onPress,
  onReorder,
  onDragChange,
}: {
  categories: readonly Category[];
  /** The row whose sheet is open, tinted like the canvas. */
  selectedId: string | null;
  onPress: (category: Category) => void;
  /** The ids top to bottom, after a drop or a screen-reader move. */
  onReorder: (ids: string[]) => void;
  /** A drag started or ended (the screen stops scrolling meanwhile). */
  onDragChange?: (dragging: boolean) => void;
}) {
  const ids = categories.map((category) => category.id);
  const idsKey = ids.join(",");
  const positions = useSharedValue<Positions>(positionsOf(ids));
  const activeId = useSharedValue<string | null>(null);
  const dragTop = useSharedValue(0);

  // Follow the saved order (after a drop, or any other change to the list).
  useEffect(() => {
    positions.set(positionsOf(idsKey ? idsKey.split(",") : []));
  }, [idsKey, positions]);

  const drop = (order: string[]) => {
    onDragChange?.(false);
    if (order.join(",") !== idsKey) onReorder(order);
  };

  return (
    <View style={{ height: categories.length * CATEGORY_ROW_HEIGHT }}>
      {categories.map((category, index) => (
        <SortableRow
          key={category.id}
          category={category}
          index={index}
          count={categories.length}
          positions={positions}
          activeId={activeId}
          dragTop={dragTop}
          selected={category.id === selectedId}
          onPress={() => onPress(category)}
          onDragStart={() => onDragChange?.(true)}
          onDrop={drop}
          onMove={(to) => {
            if (to < 0 || to >= ids.length) return;
            triggerHaptic("selection");
            onReorder(moveItem(ids, index, to));
          }}
        />
      ))}
    </View>
  );
}
