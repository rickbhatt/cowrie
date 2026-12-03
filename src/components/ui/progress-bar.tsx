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
  /** 14 tall, a 2 px ink outline on the card fill, clipping its fill. */
  md: {
    bar: "h-3.5 overflow-hidden rounded-md border-2 border-ink bg-card",
    border: 2,
    fill: "rounded-full",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /**
   * Home hero card (light): 14 tall, r6, a 2 px ink outline on the card fill. Nothing is
   * clipped; the fill rounds its own corners, and the 3×30 marker is centred on the bar.
   */
  hero: {
    bar: "h-3.5 rounded-[6px] border-2 border-ink bg-card",
    border: 2,
    fill: "rounded-[4px]",
    marker: "top-[-8px] h-[30px] w-[3px] rounded-[2px]",
    markerWidth: 3,
  },
  /** Goal cards: 12 tall, r6, a 1.5 px ink outline on the track, clipping a square fill. */
  goal: {
    bar: "h-3 overflow-hidden rounded-[6px] border-[1.5px] border-ink bg-track",
    border: 1.5,
    fill: "",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /** Home's pinned goal: 10 tall, r5, a 1.5 px ink outline on the track, clipping a square fill. */
  goalCompact: {
    bar: "h-2.5 overflow-hidden rounded-[5px] border-[1.5px] border-ink bg-track",
    border: 1.5,
    fill: "",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /** Goal detail: 14 tall, r6, a 2 px ink outline on the track, clipping a square fill. */
  goalHero: {
    bar: "h-3.5 overflow-hidden rounded-[6px] border-2 border-ink bg-track",
    border: 2,
    fill: "",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /** Cycle picker rows (light): 8 tall, r4, on the darker track. */
  mini: {
    bar: "h-2 rounded-[4px] bg-track-strong",
    border: 0,
    fill: "rounded-[4px]",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /** The selected cycle picker row (light): 8 tall, r4, a 1.5 px ink outline on the card fill. */
  miniOutlined: {
    bar: "h-2 rounded-[4px] border-[1.5px] border-ink bg-card",
    border: 1.5,
    fill: "rounded-[2.5px]",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
  /** Top categories, cycle rows: 6 tall on the darker track (the standard mini-bar grey). */
  sm: {
    bar: "h-1.5 rounded-full bg-track-strong",
    border: 0,
    fill: "rounded-full",
    marker: "-top-1 -bottom-1 w-0.5 rounded-sm",
    markerWidth: 2,
  },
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
      {/* `md` clips its fill to the rounded outline; the marker sits outside that clip. */}
      <View className={s.bar}>
        <Animated.View
          className={cn("absolute top-0 bottom-0 left-0", s.fill, fillClassName)}
          style={[fillStyle, fillColor ? { backgroundColor: fillColor } : null]}
        />
      </View>
      {marker !== undefined && width > 0 ? (
        <View
          className={cn("absolute bg-ink", s.marker)}
          style={{
            left: s.border + width * clampProgress(marker) - s.markerWidth / 2,
          }}
        />
      ) : null}
    </View>
  );
}
