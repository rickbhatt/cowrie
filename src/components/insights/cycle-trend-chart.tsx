import { useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cycleAxisLabels } from "@/domain/dates";
import { formatINRCompact } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";
import type { Cycle, CycleTrendPoint, Point } from "@/types";

import { axisLabelPlacement, smoothPath, spreadX } from "./chart-math";
import { trendIncomeLabel, trendSpentLabel } from "./labels";
import { InsightsSection } from "./section";

/** Chart height, the baseline and the height values can reach (canvas: 180 / 150 / 140). */
const HEIGHT = 180;
const BASELINE = 150;
const PLOT = 140;
/** Inset of the first and last points from the sides. */
const PAD_X = 12;
const FONT = "Manrope";
/** How long the lines take to draw across (canvas: left → right). */
const DRAW_MS = 800;

/**
 * "Last 6 cycles": income (green) and spending (brand) per cycle, oldest first. The running
 * cycle's spending point is where it's projected to end (day 4 on), reached by a dashed
 * line; before day 4 the dashed line goes to what's been spent so far. A legend under the
 * chart gives the latest cycle's income and spending in the lines' colours (drawn on the
 * chart, the lines ran through them).
 */
export function CycleTrendChart({
  points,
  onViewAll,
  play = true,
  playKey,
}: {
  points: readonly CycleTrendPoint<Cycle>[];
  /** Opens Cycle history; the "All cycles ›" link is hidden without it. */
  onViewAll?: () => void;
  /** Starts drawing the lines; until then only the axis shows (pass false while off screen). */
  play?: boolean;
  /** A new value clears the lines at once, ready to draw again. */
  playKey?: string;
}) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);
  // The lines and points are revealed left → right once the width is known and
  // `play` is on; the baseline and the cycle labels under it are there from the start.
  const drawn = useSharedValue(0);
  const measured = width > 0;
  useEffect(() => {
    if (measured && play) {
      drawn.set(
        withTiming(1, { duration: DRAW_MS, easing: Easing.out(Easing.cubic) }),
      );
    } else {
      drawn.set(0);
    }
  }, [drawn, measured, play, playKey]);
  const revealStyle = useAnimatedStyle(() => ({
    width: drawn.get() * width,
  }));

  const last = points.at(-1);
  if (!last) return null;
  const running = last.status === "running";
  const spentAt = (p: CycleTrendPoint<Cycle>) =>
    p.status === "running" ? (p.projectedPaise ?? p.spentPaise) : p.spentPaise;

  const top =
    Math.max(1, ...points.flatMap((p) => [p.incomePaise, spentAt(p)])) * 1.08;
  const y = (paise: number) => BASELINE - (paise / top) * PLOT;
  const xs = spreadX(points.length, width, PAD_X);
  const axisLabels = cycleAxisLabels(points.map((p) => p.cycle));

  const income: Point[] = points.map((p, i) => [xs[i], y(p.incomePaise)]);
  const spent: Point[] = points.map((p, i) => [xs[i], y(spentAt(p))]);
  // The running cycle's point is joined by a dashed line, not the solid curve.
  const solid = running ? spent.slice(0, -1) : spent;
  const dashed =
    running && spent.length > 1
      ? `M${spent.at(-2)![0].toFixed(1)} ${spent.at(-2)![1].toFixed(1)} L${spent.at(-1)![0].toFixed(1)} ${spent.at(-1)![1].toFixed(1)}`
      : "";

  const spentLabel = trendSpentLabel(
    last.spentPaise,
    running ? last.projectedPaise : null,
  );
  const chartLabel = `Spent vs income over the last ${points.length} ${points.length === 1 ? "cycle" : "cycles"}: ${points
    .map(
      (p, i) =>
        `${axisLabels[i]} spent ${formatINRCompact(p.spentPaise)} of ${formatINRCompact(p.incomePaise)} income`,
    )
    .join("; ")}`;

  return (
    <InsightsSection
      title={`Last ${points.length} ${points.length === 1 ? "cycle" : "cycles"}`}
      caption="Spent vs income"
      trailing={
        onViewAll ? (
          <StyledPressableScale
            accessibilityRole="link"
            accessibilityLabel="All cycles"
            accessibilityHint="Opens the cycle history"
            hitSlop={8}
            onPress={() => {
              triggerHaptic("light");
              onViewAll();
            }}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-[13px] font-extrabold text-brand-text">
              All cycles
            </Text>
            <DynamicIcon
              {...ICONS.chevronRight}
              size={14}
              className="text-brand-text"
            />
          </StyledPressableScale>
        ) : null
      }
      className="gap-3"
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={chartLabel}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        style={{ height: HEIGHT }}
      >
        {measured ? (
          <Svg width={width} height={HEIGHT}>
            <Line
              x1={0}
              y1={BASELINE}
              x2={width}
              y2={BASELINE}
              stroke={colors.border}
              strokeWidth={1}
            />
            {points.map((p, i) => {
              const place = axisLabelPlacement(xs[i], axisLabels[i], width);
              return (
                <SvgText
                  key={`label-${p.cycle.id}`}
                  x={place.x}
                  y={172}
                  textAnchor={place.anchor}
                  fontSize={10}
                  fontWeight="700"
                  fontFamily={FONT}
                  fill={colors.mutedForeground}
                >
                  {axisLabels[i]}
                </SvgText>
              );
            })}
          </Svg>
        ) : null}
        {measured ? (
          <Animated.View
            className="absolute top-0 left-0 overflow-hidden"
            style={[{ height: HEIGHT }, revealStyle]}
          >
            <Svg width={width} height={HEIGHT}>
              <Path
                d={smoothPath(income)}
                fill="none"
                stroke={colors.success}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <Path
                d={smoothPath(solid)}
                fill="none"
                stroke={colors.brand}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              {dashed ? (
                <Path
                  d={dashed}
                  fill="none"
                  stroke={colors.brand}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeDasharray="4 5"
                />
              ) : null}
              {points.map((p, i) => {
                // The running cycle is the only point in the yellow accent.
                const current = Boolean(dashed) && i === points.length - 1;
                return (
                  <Circle
                    key={p.cycle.id}
                    cx={spent[i][0]}
                    cy={spent[i][1]}
                    r={current ? 4.5 : 3.5}
                    fill={current ? colors.primary : colors.card}
                    stroke={current ? colors.onAccent : colors.brand}
                    strokeWidth={current ? 1.5 : 2}
                  />
                );
              })}
            </Svg>
          </Animated.View>
        ) : null}
      </View>
      <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
        <LegendItem
          dotClassName="bg-success"
          textClassName="text-success"
          label={trendIncomeLabel(last.incomePaise)}
        />
        <LegendItem
          dotClassName="bg-brand"
          textClassName="text-brand-text"
          label={spentLabel}
        />
      </View>
    </InsightsSection>
  );
}

/** One legend entry: a dot in the line's colour and the value in the same colour. */
function LegendItem({
  dotClassName,
  textClassName,
  label,
}: {
  dotClassName: string;
  textClassName: string;
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={cn("size-2.5 rounded-full", dotClassName)} />
      <Text
        className={cn("text-xs font-extrabold tabular-nums", textClassName)}
      >
        {label}
      </Text>
    </View>
  );
}
