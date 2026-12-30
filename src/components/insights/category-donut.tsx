import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { DynamicIcon } from "@/components/dynamic-icon";
import { money } from "@/components/home/labels";
import { Button, StyledPressableOpacity } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Text } from "@/components/ui/text";
import { formatPercent, formatSpentOfIncome } from "@/domain/analytics";
import { useTween } from "@/lib/use-tween";
import { categoryColor, ICONS, useColorScheme, useThemeColors } from "@/theme";
import type { CategorySpending, LedgerView, Paise } from "@/types";

import { donutSegments, mixSegments, sweptLength } from "./chart-math";
import { InsightsSection } from "./section";

type Basis = LedgerView["insights"]["categoryBases"][number];

const BASIS_OPTIONS = [
  { value: "spend", label: "% of spending" },
  { value: "income", label: "% of income" },
] as const;

/** Canvas: a 200 ring, r78, 22 stroke. */
const SIZE = 200;
const RADIUS = 78;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;
/** The first sweep round the ring, and the switch between the two bases. */
const SWEEP_MS = 700;
const SWITCH_MS = 400;

/**
 * "By category": a donut of the cycle's spending per category with a legend, as a share of
 * spending or of income. Without income, "% of income" shows "—" and (while the cycle runs)
 * an "Add income" button. With a single basis (Income off) there's no toggle.
 */
export function CategoryDonut({
  categories,
  spentPaise,
  incomePaise,
  bases,
  onAddIncome,
  onCategoryPress,
  play = true,
  playKey,
}: {
  categories: readonly CategorySpending[];
  spentPaise: Paise;
  incomePaise: Paise;
  /** What the donut can be a share of, from the ledger's view. */
  bases: readonly Basis[];
  /** Omit for a finished cycle. */
  onAddIncome?: () => void;
  /** Opens the category drill-down. */
  onCategoryPress: (categoryId: string) => void;
  /** Starts the first sweep; until then the ring is empty (pass false while off screen). */
  play?: boolean;
  /** A new value empties the ring at once, ready to sweep again. */
  playKey?: string;
}) {
  const [basis, setBasis] = useState<Basis>("spend");
  const scheme = useColorScheme();
  const colors = useThemeColors();
  const ofIncome = basis === "income" && bases.includes("income");
  const hasIncome = incomePaise > 0;

  // Canvas: the donut sweeps clockwise when it appears, and the % toggle animates the arc
  // lengths, so both bases are worked out and blended (0 = spending, 1 = income).
  const amounts = categories.map((c) => c.amountPaise);
  const bySpending = donutSegments(amounts, spentPaise, CIRCUMFERENCE);
  const byIncome = hasIncome
    ? donutSegments(amounts, incomePaise, CIRCUMFERENCE)
    : [];
  const sweep = useTween(play ? 1 : 0, {
    duration: SWEEP_MS,
    resetKey: playKey,
  });
  const mix = useTween(ofIncome ? 1 : 0, { duration: SWITCH_MS });
  const segments = mixSegments(bySpending, byIncome, mix, amounts.length);

  const center = !ofIncome
    ? { big: money(spentPaise), small: "spent" }
    : hasIncome
      ? {
          big: formatSpentOfIncome(spentPaise / incomePaise),
          small: "of income spent",
        }
      : { big: "—%", small: "no income yet" };

  const largest = categories[0];
  const donutLabel = largest
    ? `Spending by category${ofIncome ? " as a share of income" : ""}. ${center.big} ${center.small}. ${largest.category.name} is the largest.`
    : "Spending by category";

  return (
    <InsightsSection title="By category">
      {bases.length > 1 ? (
        <SegmentedControl
          options={BASIS_OPTIONS}
          value={basis}
          onChange={setBasis}
          accessibilityLabel="Donut basis"
        />
      ) : null}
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
            {segments.map((segment, i) => {
              const length = sweptLength(segment, sweep * CIRCUMFERENCE);
              return length > 0 ? (
                <Circle
                  key={categories[i].categoryId}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke={
                    categoryColor(categories[i].category.color, scheme).solid
                  }
                  strokeWidth={STROKE}
                  strokeDasharray={`${length} ${CIRCUMFERENCE}`}
                  strokeDashoffset={-segment.start}
                />
              ) : null;
            })}
          </G>
        </Svg>
        <View className="absolute inset-0 items-center justify-center gap-0.5 px-10">
          <Text
            className="self-stretch text-center text-2xl font-extrabold tracking-[-0.5px] tabular-nums"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {center.big}
          </Text>
          <Text
            className="text-center text-[13px] font-bold text-muted-foreground"
            numberOfLines={2}
          >
            {center.small}
          </Text>
        </View>
      </View>
      {ofIncome && !hasIncome && onAddIncome ? (
        <Button
          variant="lilac"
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
              className="min-h-[46px] flex-row items-center gap-3 py-2"
            >
              <View
                className="size-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: categoryColor(share.category.color, scheme)
                    .solid,
                }}
              />
              <Text
                className="min-w-0 flex-1 text-base font-bold"
                numberOfLines={1}
              >
                {share.category.name}
              </Text>
              <Text className="text-[15px] font-medium text-muted-foreground tabular-nums">
                {amount}
              </Text>
              <Text
                className="min-w-11 shrink-0 text-right text-base font-extrabold tabular-nums"
                numberOfLines={1}
              >
                {pct}
              </Text>
              <DynamicIcon
                {...ICONS.chevronRight}
                size={15}
                className="text-foreground"
              />
            </StyledPressableOpacity>
          );
        })}
      </View>
    </InsightsSection>
  );
}
