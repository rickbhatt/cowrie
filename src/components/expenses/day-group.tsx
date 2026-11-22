import { View } from "react-native";
import Animated from "react-native-reanimated";

import { money } from "@/components/home/labels";
import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import type { ExpenseWithCategory } from "@/data";
import { formatDayHeading, type CalendarDate } from "@/domain/dates";
import type { DayGroup } from "@/domain/expense-list";
import { formatINR } from "@/domain/money";
import { collapseOut } from "@/lib/motion";
import { openExpenseDetail } from "@/stores/entry-sheet.store";

import { expenseRowText } from "./labels";

/**
 * One day of the Expenses list: "Today" and the day's total over a card of rows. A row opens
 * the expense's details (Edit · Delete); a deleted row folds away.
 */
export function ExpenseDayGroup({
  group,
  today,
}: {
  group: DayGroup<ExpenseWithCategory>;
  today: CalendarDate;
}) {
  const heading = formatDayHeading(group.date, today);
  const total = money(group.totalPaise);
  return (
    <View className="gap-1.5">
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${heading}, ${total}`}
        className="flex-row justify-between px-1"
      >
        <Text className="text-[13px] font-bold text-muted-foreground">
          {heading}
        </Text>
        <Text className="text-[13px] font-bold text-muted-foreground tabular-nums">
          {total}
        </Text>
      </View>
      <Card variant="list" className="overflow-hidden">
        {group.expenses.map((expense) => {
          const { title, subtitle } = expenseRowText(expense);
          const amount = formatINR(expense.amountPaise);
          return (
            <Animated.View
              key={expense.id}
              exiting={collapseOut}
              className="overflow-hidden"
            >
              <ListRow
                title={title}
                subtitle={subtitle}
                amount={amount}
                leading={
                  <CategoryTile
                    color={expense.category.color}
                    icon={expense.category.icon}
                  />
                }
                chevron
                onPress={() => openExpenseDetail(expense.id)}
              />
            </Animated.View>
          );
        })}
      </Card>
    </View>
  );
}
