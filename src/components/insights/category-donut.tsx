import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { DynamicIcon } from "@/components/dynamic-icon";
import { money } from "@/components/home/labels";
import { Button, StyledPressableOpacity } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Text } from "@/components/ui/text";
import type { CategorySpending } from "@/data";
import { formatPercent } from "@/domain/analytics";
import type { Paise } from "@/domain/money";
import { categoryColor, ICONS, useColorScheme, useThemeColors } from "@/theme";

import { donutSegments } from "./chart-math";
import { InsightsSection } from "./section";

type Basis = "spend" | "income";

const BASIS_OPTIONS = [
  { value: "spend", label: "% of spending" },
  { value: "income", label: "% of income" },
] as const;

const SIZE = 220;
const RADIUS = 86;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

/**
 * "By category": a donut of the cycle's spending per category with a legend, as a share of
 * spending or of income. Without income, "% of income" shows "—" and (while the cycle runs)
 * an "Add income" button.
 */
export function CategoryDonut({
  categories,
  spentPaise,
  incomePaise,
  onAddIncome,
  onCategoryPress,
}: {
  categories: readonly CategorySpending[];
  spentPaise: Paise;
  incomePaise: Paise;
  /** Omit for a finished cycle. */
  onAddIncome?: () => void;
  /** Opens the category drill-down. */
  onCategoryPress: (categoryId: string) => void;
}) {
  const [basis, setBasis] = useState<Basis>("spend");
  const scheme = useColorScheme();
  const colors = useThemeColors();
  const ofIncome = basis === "income";
  const hasIncome = incomePaise > 0;

  const base = ofIncome ? incomePaise : spentPaise;
  const segments =
    ofIncome && !hasIncome
      ? []
      : donutSegments(
          categories.map((c) => c.amountPaise),
          base,
          CIRCUMFERENCE,
        );

  const center = !ofIncome
    ? { big: money(spentPaise), small: "spent" }
    : hasIncome
      ? {
          big: formatPercent(spentPaise / incomePaise),
          small: "of income spent",
        }
      : { big: "—%", small: "no income yet" };

  const largest = categories[0];
  const donutLabel = largest
    ? `Spending by category${ofIncome ? " as a share of income" : ""}. ${center.big} ${center.small}. ${largest.category.name} is the largest.`
    : "Spending by category";

  return (
    <InsightsSection title="By category">
      <SegmentedControl
        options={BASIS_OPTIONS}
        value={basis}
        onChange={setBasis}
        accessibilityLabel="Donut basis"
      />
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={donutLabel}
        className="self-center"
        style={{ width: SIZE, height: SIZE }}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke={colors.track}
            strokeWidth={STROKE}
          />
          <G transform={`rotate(-90 ${CENTER} ${CENTER})`}>
            {segments.map((segment, i) => (
              <Circle
                key={categories[i].categoryId}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={categoryColor(categories[i].category.color, scheme).fg}
                strokeWidth={STROKE}
                strokeDasharray={`${segment.length} ${CIRCUMFERENCE}`}
                strokeDashoffset={-segment.start}
              />
            ))}
          </G>
        </Svg>
        <View className="absolute inset-0 items-center justify-center gap-0.5 px-10">
          <Text
            className="self-stretch text-center text-[28px] font-extrabold tabular-nums"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {center.big}
          </Text>
          <Text
            className="text-center text-xs font-bold text-muted-foreground"
            numberOfLines={2}
          >
            {center.small}
          </Text>
        </View>
      </View>
      {ofIncome && !hasIncome && onAddIncome ? (
        <Button
          variant="tonal"
          className="rounded-button"
          labelClassName="text-[15px] font-extrabold"
          onPress={onAddIncome}
        >
          Add income
        </Button>
      ) : null}
      <View>
        {categories.map((share) => {
          const ratio = ofIncome ? share.shareOfIncome : share.shareOfSpending;
          const pct = ratio === null ? "—" : formatPercent(ratio);
          const amount = money(share.amountPaise);
          return (
            <StyledPressableOpacity
              key={share.categoryId}
              accessibilityRole="button"
              accessibilityLabel={`${share.category.name}: ${amount}, ${pct} of ${ofIncome ? "income" : "spending"}`}
              accessibilityHint="Opens the category"
              onPress={() => onCategoryPress(share.categoryId)}
              className="min-h-[47px] flex-row items-center gap-2.5 px-0.5 py-2"
            >
              <View
                className="size-2.5 shrink-0 rounded-[4px]"
                style={{
                  backgroundColor: categoryColor(share.category.color, scheme)
                    .fg,
                }}
              />
              <Text
                className="min-w-0 flex-1 text-sm font-bold"
                numberOfLines={1}
              >
                {share.category.name}
              </Text>
              <Text className="text-sm font-semibold text-muted-foreground tabular-nums">
                {amount}
              </Text>
              <Text className="w-11 text-right text-sm font-extrabold tabular-nums">
                {pct}
              </Text>
              <DynamicIcon
                {...ICONS.chevronRight}
                size={14}
                className="-mr-1 text-faint"
              />
            </StyledPressableOpacity>
          );
        })}
      </View>
    </InsightsSection>
  );
}
