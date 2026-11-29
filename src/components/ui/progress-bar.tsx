import { useState } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Clamps a 0–1 fraction; NaN and Infinity (e.g. x ÷ 0) read as empty. */
export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

const SIZES = {
  /** Home hero card: 14 tall, r6, a 2 px ink outline on the card fill. */
  md: {
    bar: "h-3.5 overflow-hidden rounded-md border-2 border-ink bg-card",
    border: 2,
  },
  /** Top categories, cycle rows: 6 tall on the track. */
  sm: { bar: "h-1.5 rounded-full bg-track", border: 0 },
} as const;

/**
 * A bar that fills from the left with a spring: outlined on the card fill (`md`) or a plain
 * track (`sm`). `marker` draws the elapsed-time tick at that fraction: a 2 px ink line that
 * pokes out 4 px above and below the bar.
 */
export function ProgressBar({
  value,
  marker,
  size = "md",
  fillClassName = "bg-brand",
  fillColor,
  className,
  accessibilityLabel,
}: {
  /** 0–1; clamped. */
  value: number;
  /** 0–1; clamped. */
  marker?: number;
  size?: keyof typeof SIZES;
  /** e.g. `bg-destructive` when over budget. */
  fillClassName?: string;
  /** A raw colour, for category hues. Wins over `fillClassName`. */
  fillColor?: string;
  className?: string;
  accessibilityLabel?: string;
}) {
  const s = SIZES[size];
  const [outer, setOuter] = useState(0);
  // The fill sits inside the outline.
  const width = Math.max(0, outer - s.border * 2);
  const fraction = clampProgress(value);
  const target = width * fraction;

  const fillStyle = useAnimatedStyle(() => ({
    width: withSpring(target, CLAMPED_SPRING),
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      onLayout={(e) => setOuter(e.nativeEvent.layout.width)}
      className={cn("relative", className)}
    >
      {/* The bar clips its fill to the rounded outline; the marker sits outside that clip. */}
      <View className={s.bar}>
        <Animated.View
          className={cn(
            "absolute top-0 bottom-0 left-0 rounded-full",
            fillClassName,
          )}
          style={[fillStyle, fillColor ? { backgroundColor: fillColor } : null]}
        />
      </View>
      {marker !== undefined && width > 0 ? (
        <View
          className="absolute -top-1 -bottom-1 w-0.5 rounded-sm bg-ink"
          style={{ left: s.border + width * clampProgress(marker) - 1 }}
        />
      ) : null}
    </View>
  );
}
