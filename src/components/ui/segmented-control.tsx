import { useEffect, useRef, useState } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

const SIZES = {
  /** Insights "Amount / % of income": 36 segments, r10 in an r14 track. */
  md: {
    track: "rounded-[14px]",
    item: "h-9 rounded-[10px]",
    label: "text-[13px]",
  },
  /** Settings Appearance: 42 segments, r14 in an r18 track. */
  lg: {
    track: "rounded-[18px]",
    item: "h-[42px] rounded-icon-button",
    label: "text-sm",
  },
} as const;

/** Track padding and gap between segments (canvas: 4 / 4). */
const PAD = 4;
const GAP = 4;

export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * Equal-width segments with a raised "thumb" that springs to the selected one. `size="md"`
 * sits on a card (raised track); `size="lg"` sits on the screen background (field track).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  accessibilityLabel,
  className,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: keyof typeof SIZES;
  accessibilityLabel?: string;
  className?: string;
}) {
  const s = SIZES[size];
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const segment =
    width > 0
      ? (width - PAD * 2 - GAP * (options.length - 1)) / options.length
      : 0;

  // The thumb's offset lives in a shared value so re-renders (e.g. a theme switch) don't
  // restart the animation. It jumps into place on first layout and after a resize, and only
  // springs (clamped, no overshoot) when the selection changes.
  const offset = useSharedValue(0);
  const placed = useRef<{ index: number; segment: number } | null>(null);
  useEffect(() => {
    if (segment <= 0) return;
    const target = index * (segment + GAP);
    const last = placed.current;
    if (last && last.index !== index && last.segment === segment) {
      offset.set(withSpring(target, CLAMPED_SPRING));
    } else {
      offset.set(target);
    }
    placed.current = { index, segment };
  }, [index, segment, offset]);

  const thumbStyle = useAnimatedStyle(() => ({
    width: segment,
    transform: [{ translateX: offset.get() }],
  }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      className={cn(
        "flex-row gap-1 overflow-hidden p-1",
        size === "lg" ? "bg-field" : "bg-raised",
        s.track,
        className,
      )}
    >
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          className={cn(
            "absolute top-1 left-1 bg-segment-on shadow-segment",
            s.item,
          )}
          style={thumbStyle}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (selected) return;
              triggerHaptic("selection");
              onChange(option.value);
            }}
            className={cn("flex-1 items-center justify-center", s.item)}
          >
            <Text
              className={cn(
                s.label,
                selected
                  ? "font-extrabold text-foreground"
                  : "font-bold text-muted-foreground",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
