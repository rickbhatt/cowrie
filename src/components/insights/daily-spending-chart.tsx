import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import Svg, { Line } from "react-native-svg";

import { wholeRupees } from "@/components/home/labels";
import { Badge } from "@/components/ui/chip";
import { Text } from "@/components/ui/text";
import { formatINRCompact } from "@/domain/money";
import { BAR_STAGGER_MS, CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useColorScheme, useThemeColors } from "@/theme";
import type { DailySpending, Projection } from "@/types";

import { dailyAxisLabels, dailyScaleTop, peakLabelLift } from "./chart-math";
import { dailyAverageLabel, latestDaysLabel } from "./labels";
import { InsightsSection } from "./section";

/** Bar area height (canvas: 160). */
const HEIGHT = 160;
/** Room above the bars for the tallest bar's amount (canvas: 20). */
const HEADROOM = 20;
/** The peak label's line height (11 px text), for keeping it off the average line. */
const PEAK_LABEL_HEIGHT = 15;
/** Shortest bar, so a day with little spending still shows. */
const MIN_BAR = 4;
/** Room for at least this many days, so a ledger's first days aren't one card-wide bar. */
const MIN_SLOTS = 5;

/** Empty slots after the last day of a very short period. */
function emptySlots(dayCount: number) {
  return Array.from({ length: Math.max(0, MIN_SLOTS - dayCount) }, (_, i) => (
    <View key={`empty-${i}`} className="flex-1" />
  ));
}

/**
 * "Daily spending": a bar per day of the cycle, or of the last 30 days of a long period (one
 * day far above the rest stops at the top, so the others stay readable; see `dailyScaleTop`),
 * and (running cycle, day 4 on) dashed bars at the daily average for the days still to come: the
 * projection. In dark, today's bar is yellow, as it's still filling up. The tallest bar has its amount
 * above it ("₹18k"). A dashed line marks the daily average (its amount is in the caption).
 */
export function DailySpendingChart({
  daily,
  projection,
}: {
  daily: DailySpending;
  projection: Projection;
}) {
  const colors = useThemeColors();
  const light = useColorScheme() === "light";
  const { days, averagePaise, lastDays } = daily;
  const finished = projection.kind === "finished";
  const projecting = projection.kind === "ready";
  const average = averagePaise ?? 0;

  const pastAmounts = days.filter((d) => !d.isFuture).map((d) => d.amountPaise);
  const top = dailyScaleTop(pastAmounts, average);
  // An outlier above the scale stops at the top; its label gives the real amount.
  const px = (amount: number) =>
    Math.max(MIN_BAR, (Math.min(amount, top) / top) * HEIGHT);
  // The average line, measured from the top of the chart (bars sit below the headroom).
  const averageY = HEADROOM + HEIGHT - (Math.min(average, top) / top) * HEIGHT;
  // The first day with the most spending gets its amount above the bar.
  const peak = Math.max(0, ...pastAmounts);
  const peakIndex =
    peak > 0 ? days.findIndex((d) => d.amountPaise === peak) : -1;
  // Near the right edge the label lines up with the bar's right side, so it stays in the card.
  const peakAlignEnd = peakIndex > (days.length * 3) / 4;
  // The label sits above the peak bar, lifted over the average line if that would cross it.
  const peakLift = peakLabelLift(
    HEADROOM + HEIGHT - px(peak),
    average > 0 ? averageY : null,
    PEAK_LABEL_HEIGHT,
  );

  const badge =
    projection.kind === "ready" ? (
      <Badge tone="brand" className="shrink-0" labelClassName="text-[13px]">
        {`Projected ${wholeRupees(projection.projectedPaise)}`}
      </Badge>
    ) : projection.kind === "not-enough-data" ? (
      <Badge tone="neutral" className="shrink-0" labelClassName="text-[13px]">
        Not enough data yet
      </Badge>
    ) : null;

  const averageLabel =
    [latestDaysLabel(lastDays), dailyAverageLabel(averagePaise, finished)]
      .filter(Boolean)
      .join(" · ") || null;
  const chartLabel = [
    `Daily spending over ${days.length} ${days.length === 1 ? "day" : "days"}`,
    averageLabel,
    projection.kind === "ready"
      ? `projected ${wholeRupees(projection.projectedPaise)} by the end`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <InsightsSection
      title="Daily spending"
      caption={averageLabel}
      trailing={badge}
      alignTrailing="start"
      className="gap-3.5"
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={chartLabel}
        className="flex-row items-end gap-[3px]"
        style={{ height: HEIGHT + HEADROOM, paddingTop: HEADROOM }}
      >
        {days.map((day, i) => {
          if (day.isFuture) {
            return projecting && average > 0 ? (
              <GrowingBar
                key={day.date}
                index={i}
                height={px(average)}
                className="rounded-t-[3px] rounded-b-[1px] border-[1.5px] border-dashed border-brand bg-brand-soft opacity-60"
              />
            ) : (
              <View key={day.date} className="flex-1" />
            );
          }
          return (
            <GrowingBar
              key={day.date}
              index={i}
              height={px(day.amountPaise)}
              className={cn(
                "rounded-t-[3px] rounded-b-[1px]",
                // Blue bars with an ink outline (off-white in dark); no-spend days are a
                // pale stub. In dark, the yellow accent marks today.
                day.isToday && !finished && !light
                  ? "border-[1.5px] border-on-accent bg-primary"
                  : day.amountPaise === 0
                    ? "bg-chart-bar-soft"
                    : "border-[1.2px] border-chart-bar-line bg-chart-bar",
              )}
            >
              {i === peakIndex ? (
                <Text
                  className={cn(
                    "absolute w-12 text-[11px] leading-[15px] font-normal text-foreground",
                    peakAlignEnd ? "right-0 text-right" : "left-0",
                  )}
                  style={{ bottom: "100%", marginBottom: peakLift }}
                  numberOfLines={1}
                >
                  {formatINRCompact(day.amountPaise)}
                </Text>
              ) : null}
            </GrowingBar>
          );
        })}
        {emptySlots(days.length)}
        {average > 0 ? (
          <Svg
            width="100%"
            height={HEIGHT + HEADROOM}
            style={{ position: "absolute", left: 0, top: 0 }}
            pointerEvents="none"
          >
            <Line
              x1="0"
              x2="100%"
              y1={averageY}
              y2={averageY}
              stroke={light ? colors.faint : colors.mutedForeground}
              strokeOpacity={light ? 1 : 0.7}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
          </Svg>
        ) : null}
      </View>
      <AxisLabels days={days} />
    </InsightsSection>
  );
}

/**
 * A bar that grows up from the baseline to `height` (canvas: staggered 15 ms per bar), and
 * springs to a new height when the amount changes.
 */
function GrowingBar({
  index,
  height,
  className,
  children,
}: {
  index: number;
  height: number;
  className?: string;
  children?: ReactNode;
}) {
  const grown = useSharedValue(0);
  useEffect(() => {
    grown.set(
      withDelay(index * BAR_STAGGER_MS, withSpring(height, CLAMPED_SPRING)),
    );
  }, [grown, index, height]);
  const style = useAnimatedStyle(() => ({ height: grown.get() }));
  return (
    <Animated.View className={cn("flex-1", className)} style={style}>
      {children}
    </Animated.View>
  );
}

/** Dates under the bars, each centred on its day (the first and last flush to the edges). */
function AxisLabels({ days }: { days: DailySpending["days"] }) {
  const labels = dailyAxisLabels(days);
  return (
    <View
      className="h-[17px] flex-row gap-[3px]"
      importantForAccessibility="no-hide-descendants"
    >
      {days.map((day, i) => {
        const label = labels.find((l) => l.index === i);
        return (
          <View key={day.date} className="flex-1 items-center">
            {label ? (
              <Text
                className={cn(
                  "absolute w-16 text-xs font-normal text-foreground",
                  label.align === "start" && "left-0 text-left",
                  label.align === "end" && "right-0 text-right",
                  label.align === "center" && "text-center",
                )}
                numberOfLines={1}
              >
                {label.label}
              </Text>
            ) : null}
          </View>
        );
      })}
      {emptySlots(days.length)}
    </View>
  );
}
