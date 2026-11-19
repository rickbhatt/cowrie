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
  /** Summary card: 10 tall. */
  md: "h-2.5",
  /** Top categories: 6 tall. */
  sm: "h-1.5",
} as const;

/**
 * A rounded bar on the track colour that fills from the left with a spring. `marker` draws the
 * canvas's elapsed-time tick (a 2 × 18 faint line) at that fraction.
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
  const [width, setWidth] = useState(0);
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
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className={cn("relative rounded-full bg-track", SIZES[size], className)}
    >
      <Animated.View
        className={cn(
          "absolute top-0 bottom-0 left-0 rounded-full",
          fillClassName,
        )}
        style={[fillStyle, fillColor ? { backgroundColor: fillColor } : null]}
      />
      {marker !== undefined && width > 0 ? (
        <View
          className="absolute -top-1 h-[18px] w-0.5 rounded-sm bg-faint"
          style={{ left: width * clampProgress(marker) - 1 }}
        />
      ) : null}
    </View>
  );
}
