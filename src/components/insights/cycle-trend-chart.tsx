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
import type { Cycle } from "@/data";
import type { CycleTrendPoint } from "@/domain/analytics";
import { formatMonthSpan } from "@/domain/dates";
import { formatINRCompact } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS, useThemeColors } from "@/theme";

import { smoothPath, spreadX, type Point } from "./chart-math";
import { trendIncomeLabel, trendSpentLabel } from "./labels";
import { InsightsSection } from "./section";

/** Chart height, the baseline and the height values can reach (canvas: 180 / 150 / 140). */
const HEIGHT = 180;
const BASELINE = 150;
const PLOT = 140;
/** Inset of the first and last points from the sides. */
const PAD_X = 12;
/** Keeps the two right-hand labels from overlapping. */
const LABEL_GAP = 14;
const FONT = "Manrope";
/** How long the lines take to draw across (canvas: left → right). */
const DRAW_MS = 800;

/**
 * "Last 6 cycles": income (green) and spending (brand) per cycle, oldest first. The running
 * cycle's spending point is where it's projected to end (day 4 on), reached by a dashed
 * line; before day 4 the dashed line goes to what's been spent so far.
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
  // The lines, points and their labels are revealed left → right once the width is known and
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

  const income: Point[] = points.map((p, i) => [xs[i], y(p.incomePaise)]);
  const spent: Point[] = points.map((p, i) => [xs[i], y(spentAt(p))]);
  // The running cycle's point is joined by a dashed line, not the solid curve.
  const solid = running ? spent.slice(0, -1) : spent;
  const dashed =
    running && spent.length > 1
      ? `M${spent.at(-2)![0].toFixed(1)} ${spent.at(-2)![1].toFixed(1)} L${spent.at(-1)![0].toFixed(1)} ${spent.at(-1)![1].toFixed(1)}`
      : "";

  // Right-hand labels: income above its last point, spending below; pushed apart if close.
  let incomeLabelY = y(last.incomePaise) - 10;
  let spentLabelY = y(spentAt(last)) + 22;
  if (spentAt(last) > last.incomePaise) {
    incomeLabelY = y(last.incomePaise) + 22;
    spentLabelY = y(spentAt(last)) - 10;
  }
  if (Math.abs(incomeLabelY - spentLabelY) < LABEL_GAP) {
    const mid = (incomeLabelY + spentLabelY) / 2;
    const incomeAbove = incomeLabelY <= spentLabelY;
    incomeLabelY = mid + (incomeAbove ? -LABEL_GAP / 2 : LABEL_GAP / 2);
    spentLabelY = mid + (incomeAbove ? LABEL_GAP / 2 : -LABEL_GAP / 2);
  }
  const clampY = (v: number) => Math.min(BASELINE - 4, Math.max(11, v));

  const spentLabel = trendSpentLabel(
    last.spentPaise,
    running ? last.projectedPaise : null,
  );
  const chartLabel = `Spent vs income over the last ${points.length} ${points.length === 1 ? "cycle" : "cycles"}: ${points
    .map(
      (p) =>
        `${formatMonthSpan(p.cycle.startDate, p.cycle.endDate)} spent ${formatINRCompact(p.spentPaise)} of ${formatINRCompact(p.incomePaise)} income`,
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
            onPressIn={() => triggerHaptic("light")}
            onPress={onViewAll}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-[13px] font-extrabold text-brand-strong">
              All cycles
            </Text>
            <DynamicIcon
              {...ICONS.chevronRight}
              size={14}
              className="text-brand-strong"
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
            {points.map((p, i) => (
              <SvgText
                key={`label-${p.cycle.id}`}
                x={xs[i]}
                y={172}
                textAnchor="middle"
                fontSize={10}
                fontWeight="700"
                fontFamily={FONT}
                fill={colors.mutedForeground}
              >
                {formatMonthSpan(p.cycle.startDate, p.cycle.endDate)}
              </SvgText>
            ))}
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
              {points.map((p, i) => (
                <Circle
                  key={p.cycle.id}
                  cx={spent[i][0]}
                  cy={spent[i][1]}
                  r={3.5}
                  fill={colors.card}
                  stroke={colors.brand}
                  strokeWidth={2}
                />
              ))}
              <SvgText
                x={width - 8}
                y={clampY(incomeLabelY)}
                textAnchor="end"
                fontSize={11}
                fontWeight="800"
                fontFamily={FONT}
                fill={colors.success}
              >
                {trendIncomeLabel(last.incomePaise)}
              </SvgText>
              <SvgText
                x={width - 8}
                y={clampY(spentLabelY)}
                textAnchor="end"
                fontSize={11}
                fontWeight="800"
                fontFamily={FONT}
                fill={colors.brandStrong}
              >
                {spentLabel}
              </SvgText>
            </Svg>
          </Animated.View>
        ) : null}
      </View>
    </InsightsSection>
  );
}
