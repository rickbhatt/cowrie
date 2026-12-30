import { useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
  TSpan,
} from "react-native-svg";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cycleAxisLabels } from "@/domain/dates";
import { formatINRCompact } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS, useColorScheme, useThemeColors } from "@/theme";
import type { Cycle, CycleTrendPoint, Point } from "@/types";

import {
  axisLabelLines,
  axisLabelPlacement,
  linePath,
  spreadX,
} from "./chart-math";
import { trendIncomeLabel, trendSpentLabel } from "./labels";
import { InsightsSection } from "./section";

/**
 * The plot is 190 high with its baseline at 180 and values reaching 168 above it (canvas).
 * The cycle labels (12 px; a month span over two lines, "Oct –" / "Nov") sit 10 below it.
 */
const PLOT_HEIGHT = 190;
const BASELINE = 180;
const PLOT = 168;
const LABEL_FONT = 12;
const LABEL_LINE = 15;
const LABEL_Y = PLOT_HEIGHT + 10 + LABEL_FONT;
/** Inset of the first and last points from the sides. */
const PAD_X = 8;
const FONT = "Manrope";
/** How long the lines take to draw across (canvas: left → right). */
const DRAW_MS = 800;

/**
 * "Last 6 cycles": income (green) and spending (brand) per cycle, oldest first. The running
 * cycle's spending point is where it's projected to end (day 4 on), reached by a dashed
 * line; before day 4 the dashed line goes to what's been spent so far. A legend under the
 * chart gives the latest cycle's income and spending in the lines' colours (drawn on the
 * chart, the lines ran through them). With Income off there's only the spending line.
 */
export function CycleTrendChart({
  points,
  showsIncome = true,
  onViewAll,
  play = true,
  playKey,
}: {
  points: readonly CycleTrendPoint<Cycle>[];
  /** The income line, from the ledger's view. */
  showsIncome?: boolean;
  /** Opens Cycle history; the "All cycles ›" link is hidden without it. */
  onViewAll?: () => void;
  /** Starts drawing the lines; until then only the axis shows (pass false while off screen). */
  play?: boolean;
  /** A new value clears the lines at once, ready to draw again. */
  playKey?: string;
}) {
  const colors = useThemeColors();
  const light = useColorScheme() === "light";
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
    Math.max(
      1,
      ...points.map(spentAt),
      ...(showsIncome ? points.map((p) => p.incomePaise) : []),
    ) * 1.08;
  const y = (paise: number) => BASELINE - (paise / top) * PLOT;
  const xs = spreadX(points.length, width, PAD_X);
  const axisLabels = cycleAxisLabels(points.map((p) => p.cycle));
  const labelLines = axisLabels.map(axisLabelLines);
  const lineCount = Math.max(1, ...labelLines.map((l) => l.length));
  const chartHeight = LABEL_Y + (lineCount - 1) * LABEL_LINE + 4;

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
  const chartLabel = `${showsIncome ? "Spent vs income" : "Spent"} over the last ${points.length} ${points.length === 1 ? "cycle" : "cycles"}: ${points
    .map(
      (p, i) =>
        `${axisLabels[i]} spent ${formatINRCompact(p.spentPaise)}${showsIncome ? ` of ${formatINRCompact(p.incomePaise)} income` : ""}`,
    )
    .join("; ")}`;

  return (
    <InsightsSection
      title={`Last ${points.length} ${points.length === 1 ? "cycle" : "cycles"}`}
      caption={showsIncome ? "Spent vs income" : "Spent per cycle"}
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
            <Text className="text-[15px] font-extrabold text-brand-text">
              All cycles
            </Text>
            <DynamicIcon
              {...ICONS.chevronRight}
              size={15}
              className="text-brand-text"
            />
          </StyledPressableScale>
        ) : null
      }
      className="gap-2.5"
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={chartLabel}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        style={{ height: chartHeight }}
      >
        {measured ? (
          <Svg width={width} height={chartHeight}>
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
                  y={LABEL_Y}
                  textAnchor={place.anchor}
                  fontSize={LABEL_FONT}
                  fontWeight="400"
                  fontFamily={FONT}
                  fill={colors.foreground}
                >
                  {labelLines[i].map((line, l) => (
                    <TSpan
                      key={line}
                      x={place.x}
                      dy={l === 0 ? 0 : LABEL_LINE}
                    >
                      {line}
                    </TSpan>
                  ))}
                </SvgText>
              );
            })}
          </Svg>
        ) : null}
        {measured ? (
          <Animated.View
            className="absolute top-0 left-0 overflow-hidden"
            style={[{ height: chartHeight }, revealStyle]}
          >
            <Svg width={width} height={chartHeight}>
              {showsIncome ? (
                <Path
                  d={linePath(income)}
                  fill="none"
                  stroke={colors.success}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              <Path
                d={linePath(solid)}
                fill="none"
                stroke={colors.brand}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {dashed ? (
                <Path
                  d={dashed}
                  fill="none"
                  stroke={colors.brand}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeDasharray="5 5"
                />
              ) : null}
              {points.map((p, i) => {
                // Light: every point is white with an ink ring. Dark: the running cycle is the
                // only point in the yellow accent.
                const current =
                  !light && Boolean(dashed) && i === points.length - 1;
                return (
                  <Circle
                    key={p.cycle.id}
                    cx={spent[i][0]}
                    cy={spent[i][1]}
                    r={current || light ? 4.5 : 3.5}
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
      <View className="flex-row flex-wrap gap-x-4 gap-y-1.5 pt-1">
        {showsIncome ? (
          <LegendItem
            dotClassName="bg-success"
            textClassName="text-success"
            label={trendIncomeLabel(last.incomePaise)}
          />
        ) : null}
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
      <View className={cn("size-[9px] rounded-full", dotClassName)} />
      <Text
        className={cn("text-sm font-extrabold tabular-nums", textClassName)}
      >
        {label}
      </Text>
    </View>
  );
}
