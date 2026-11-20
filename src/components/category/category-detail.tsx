import { View } from "react-native";
import Animated from "react-native-reanimated";

import { expenseMeta, money } from "@/components/home/labels";
import { comparisonLabel } from "@/components/insights/labels";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import type { CategoryDetail } from "@/data";
import { formatMonthSpan, type CalendarDate } from "@/domain/dates";
import { formatINR, formatINRCompact } from "@/domain/money";
import { collapseOut } from "@/lib/motion";
import { useCategoryColor } from "@/theme";

import {
  categoryCountLabel,
  categoryDeltaBadge,
  categoryShareLine,
  trendBarHeights,
} from "./labels";

/** Height the tallest trend bar reaches (canvas: 84 in a 120 row). */
const BAR_HEIGHT = 84;

/** The category's 52 tile, its name and "14 expenses this cycle". */
export function CategoryHeading({ detail }: { detail: CategoryDetail }) {
  const { category, expenses } = detail;
  return (
    <View className="flex-row items-center gap-3.5">
      <CategoryTile color={category.color} icon={category.icon} size="lg" />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          role="heading"
          className="text-2xl font-extrabold tracking-[-0.5px]"
          numberOfLines={1}
        >
          {category.name}
        </Text>
        <Text className="text-[13px] font-semibold text-muted-foreground">
          {categoryCountLabel(expenses.length)}
        </Text>
      </View>
    </View>
  );
}

/**
 * The amount spent in the category, its share of spending and income, the change against
 * the previous cycle, and bars for up to six cycles ending with this one.
 */
export function CategoryAmountCard({ detail }: { detail: CategoryDetail }) {
  const { fg } = useCategoryColor(detail.category.color);
  const amount = money(detail.amountPaise);
  const share = categoryShareLine(detail.shareOfSpending, detail.shareOfIncome);
  const vs = comparisonLabel(detail, detail.previous);
  const badge = categoryDeltaBadge(detail.delta, vs);

  const heights = trendBarHeights(
    detail.trend.map((p) => p.amountPaise),
    BAR_HEIGHT,
  );
  const lastIndex = detail.trend.length - 1;
  const trendLabel = detail.trend
    .map(
      (p) =>
        `${formatMonthSpan(p.cycle.startDate, p.cycle.endDate)} ${formatINRCompact(p.amountPaise)}`,
    )
    .join(", ");

  return (
    <Card className="gap-3.5 rounded-card p-[18px]">
      <View
        accessible
        accessibilityLabel={[amount, share, badge?.label]
          .filter(Boolean)
          .join(". ")}
        className="flex-row items-end justify-between gap-3"
      >
        <View className="min-w-0 shrink gap-1">
          <Text
            className="text-[40px] leading-[40px] font-extrabold tracking-[-1.5px] tabular-nums"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {amount}
          </Text>
          <Text className="text-[13px] font-bold text-muted-foreground">
            {share}
          </Text>
        </View>
        {badge ? (
          <Badge tone={badge.tone} className="shrink-0 self-end">
            {badge.label}
          </Badge>
        ) : null}
      </View>

      {detail.trend.length > 1 ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Spending in ${detail.category.name} by cycle: ${trendLabel}`}
          className="gap-2.5"
        >
          <View className="h-[120px] flex-row items-end gap-2.5 pt-[18px]">
            {detail.trend.map((point, i) => {
              const current = i === lastIndex;
              return (
                <View
                  key={point.cycle.id}
                  className="h-full flex-1 items-center justify-end gap-1.5"
                >
                  <Text className="text-[10px] font-extrabold text-muted-foreground tabular-nums">
                    {formatINRCompact(point.amountPaise)}
                  </Text>
                  <View
                    className="w-full rounded-t-lg rounded-b-[4px]"
                    style={{
                      height: heights[i],
                      backgroundColor: fg,
                      opacity: current ? 1 : 0.28,
                    }}
                  />
                </View>
              );
            })}
          </View>
          <View className="flex-row gap-2.5">
            {detail.trend.map((point, i) => (
              <Text
                key={point.cycle.id}
                className={
                  i === lastIndex
                    ? "flex-1 text-center text-[10px] font-bold"
                    : "flex-1 text-center text-[10px] font-bold text-muted-foreground"
                }
                numberOfLines={1}
              >
                {formatMonthSpan(point.cycle.startDate, point.cycle.endDate)}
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
  today,
}: {
  detail: CategoryDetail;
  today: CalendarDate;
}) {
  const { expenses, category } = detail;
  return (
    <View className="gap-1.5">
      <View className="flex-row justify-between px-1">
        <Text className="text-[13px] font-bold text-muted-foreground">
          This cycle
        </Text>
        {expenses.length > 1 ? (
          <Text className="text-[13px] font-bold text-muted-foreground">
            Newest first
          </Text>
        ) : null}
      </View>
      {expenses.length > 0 ? (
        <Card variant="list" className="overflow-hidden rounded-[22px]">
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
                className="h-auto min-h-11 py-[11px]"
              />
            </Animated.View>
          ))}
        </Card>
      ) : (
        <Card className="items-center py-8">
          <Text className="text-center text-[15px] text-muted-foreground">
            Nothing spent on {category.name} in this cycle.
          </Text>
        </Card>
      )}
    </View>
  );
}
