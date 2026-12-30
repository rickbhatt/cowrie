import { View } from "react-native";
import Animated from "react-native-reanimated";

import { expenseMeta, money } from "@/components/home/labels";
import { axisLabelLines } from "@/components/insights/chart-math";
import { comparisonLabel } from "@/components/insights/labels";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { cycleAxisLabels } from "@/domain/dates";
import { formatINR, formatINRCompact } from "@/domain/money";
import { collapseOut } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useCategoryColor, useColorScheme } from "@/theme";
import type { CalendarDate, CategoryDetail, LedgerView } from "@/types";

import {
  categoryCountLabel,
  categoryDeltaBadge,
  categoryShareLine,
  trendBarHeights,
} from "./labels";

/** Height the tallest trend bar reaches (canvas: 104 in a 150 row). */
const BAR_HEIGHT = 104;
/** Height of a bar with little or nothing spent (canvas: 8). */
const BAR_STUB = 8;
/** Dark: older cycles' bars are the category hue at 25% alpha over the card. */
const DARK_FADED_OPACITY = 0.25;

/** The category's 52 tile, its name and "14 expenses this cycle". */
export function CategoryHeading({
  detail,
  view,
}: {
  detail: CategoryDetail;
  view: LedgerView;
}) {
  const { category, expenses } = detail;
  return (
    <View className="flex-row items-center gap-3.5">
      <CategoryTile
        color={category.color}
        icon={category.icon}
        size="lg"
        className="rounded-[16px]"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          role="heading"
          className="text-[28px] font-extrabold tracking-[-0.6px]"
          numberOfLines={1}
        >
          {category.name}
        </Text>
        <Text className="text-[15px] font-medium text-muted-foreground">
          {categoryCountLabel(expenses.length, view.period === "cycles")}
        </Text>
      </View>
    </View>
  );
}

/**
 * The amount spent in the category, its share of spending and income, the change against
 * the previous cycle, and bars for up to six cycles ending with this one. The ledger's view
 * drops the share of income (Income off) and the comparisons (Cycles off).
 */
export function CategoryAmountCard({
  detail,
  view,
}: {
  detail: CategoryDetail;
  view: LedgerView;
}) {
  const { solid: fg } = useCategoryColor(detail.category.color);
  const light = useColorScheme() === "light";
  const amount = money(detail.amountPaise);
  const share = categoryShareLine(
    detail.shareOfSpending,
    detail.shareOfIncome,
    {
      usesCycles: view.period === "cycles",
      tracksIncome: view.tracksIncome,
    },
  );
  const vs = comparisonLabel(detail, detail.previous);
  const badge = categoryDeltaBadge(detail.delta, vs);

  const heights = trendBarHeights(
    detail.trend.map((p) => p.amountPaise),
    BAR_HEIGHT,
    BAR_STUB,
  );
  const lastIndex = detail.trend.length - 1;
  const axisLabels = cycleAxisLabels(detail.trend.map((p) => p.cycle));
  const trendLabel = detail.trend
    .map((p, i) => `${axisLabels[i]} ${formatINRCompact(p.amountPaise)}`)
    .join(", ");

  return (
    <Card className="gap-4">
      <View
        accessible
        accessibilityLabel={[amount, share, badge?.label]
          .filter(Boolean)
          .join(". ")}
        className="gap-1.5"
      >
        <Text
          className="text-[40px] leading-[40px] font-extrabold tracking-[-1.4px] tabular-nums"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {amount}
        </Text>
        <View className="flex-row items-center justify-between gap-2.5">
          <Text className="min-w-0 shrink text-[15px] font-bold text-muted-foreground">
            {share}
          </Text>
          {badge ? (
            <Badge
              tone={badge.tone}
              className="shrink-0 self-center"
              labelClassName="text-[13px]"
            >
              {badge.label}
            </Badge>
          ) : null}
        </View>
      </View>

      {detail.trend.length > 1 ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Spending in ${detail.category.name} over the last ${detail.trend.length} cycles: ${trendLabel}`}
          className="gap-2"
        >
          <Text className="text-sm font-normal text-foreground">
            {`Last ${detail.trend.length} cycles`}
          </Text>
          <View className="h-[150px] flex-row items-end gap-2">
            {detail.trend.map((point, i) => {
              const current = i === lastIndex;
              return (
                <View
                  key={point.cycle.id}
                  className="h-full flex-1 items-center justify-end gap-1.5"
                >
                  <Text className="text-xs font-normal text-foreground tabular-nums">
                    {formatINRCompact(point.amountPaise)}
                  </Text>
                  {/* Light: this cycle blue with an ink outline, earlier ones pale blue.
                      Dark: the category hue, faded for earlier cycles. */}
                  <View
                    className={cn(
                      "w-full rounded-t-[10px] rounded-b-[4px]",
                      light &&
                        (current
                          ? "border-[1.2px] border-chart-bar-line bg-chart-bar"
                          : "bg-chart-bar-soft"),
                    )}
                    style={[
                      { height: heights[i] },
                      light
                        ? null
                        : {
                            backgroundColor: fg,
                            opacity: current ? 1 : DARK_FADED_OPACITY,
                          },
                    ]}
                  />
                </View>
              );
            })}
          </View>
          <View className="flex-row gap-2">
            {detail.trend.map((point, i) => (
              <Text
                key={point.cycle.id}
                className="flex-1 text-center text-[13px] font-normal text-foreground"
                numberOfLines={2}
              >
                {/* A month span over two lines ("Oct –" / "Nov"), as on the Insights trend. */}
                {axisLabelLines(axisLabels[i]).join("\n")}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** "This cycle · Newest first" over the category's expenses (editing is on the Expenses list). */
export function CategoryExpenses({
  detail,
  view,
  today,
}: {
  detail: CategoryDetail;
  view: LedgerView;
  today: CalendarDate;
}) {
  const { expenses, category } = detail;
  const hasCycles = view.period === "cycles";
  return (
    <View className="gap-1.5">
      <View className="flex-row justify-between px-1">
        <Text className="text-[15px] font-bold text-muted-foreground">
          {hasCycles ? "This cycle" : "Expenses"}
        </Text>
        {expenses.length > 1 ? (
          <Text className="text-[15px] font-bold text-muted-foreground">
            Newest first
          </Text>
        ) : null}
      </View>
      {expenses.length > 0 ? (
        <Card variant="list" className="overflow-hidden">
          {expenses.map((expense) => (
            <Animated.View
              key={expense.id}
              exiting={collapseOut}
              className="overflow-hidden"
            >
              <ListRow
                title={expense.note || category.name}
                subtitle={expenseMeta(
                  expense.date,
                  today,
                  expense.paymentMethod,
                )}
                amount={formatINR(expense.amountPaise)}
                className="h-auto min-h-[52px] px-5 py-2.5"
                titleClassName="text-base"
                subtitleClassName="text-[13px] font-medium"
                amountClassName="text-base"
              />
            </Animated.View>
          ))}
        </Card>
      ) : (
        <Card className="items-center py-8">
          <Text className="text-center text-[15px] text-muted-foreground">
            Nothing spent on {category.name}
            {hasCycles ? " in this cycle" : " yet"}.
          </Text>
        </Card>
      )}
    </View>
  );
}
