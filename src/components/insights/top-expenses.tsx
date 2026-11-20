import { View } from "react-native";

import { expenseMeta } from "@/components/home/labels";
import { CategoryTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import type { ExpenseWithCategory } from "@/data";
import type { CalendarDate } from "@/domain/dates";
import { formatINR } from "@/domain/money";

import { InsightsSection } from "./section";

/** "Top 5 expenses": the cycle's largest expenses, ranked. */
export function TopExpenses({
  expenses,
  today,
}: {
  expenses: readonly ExpenseWithCategory[];
  today: CalendarDate;
}) {
  return (
    <InsightsSection
      title={`Top ${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}`}
      className="gap-1 pb-2"
    >
      <View>
        {expenses.map((expense, i) => {
          const title = expense.note || expense.category.name;
          const meta = expenseMeta(expense.date, today, expense.paymentMethod);
          const amount = formatINR(expense.amountPaise);
          return (
            <View
              key={expense.id}
              accessible
              accessibilityLabel={`${i + 1}. ${title}, ${amount}, ${meta}`}
              className="flex-row items-center gap-3 py-2"
            >
              <Text className="w-[22px] text-[13px] font-extrabold text-muted-foreground">
                {i + 1}
              </Text>
              <CategoryTile
                color={expense.category.color}
                icon={expense.category.icon}
                size="sm"
                className="size-9 rounded-xl"
              />
              <View className="min-w-0 flex-1 gap-px">
                <Text className="text-sm font-bold" numberOfLines={1}>
                  {title}
                </Text>
                <Text
                  className="text-xs font-semibold text-muted-foreground"
                  numberOfLines={1}
                >
                  {meta}
                </Text>
              </View>
              <Text className="text-sm font-extrabold tabular-nums">
                {amount}
              </Text>
            </View>
          );
        })}
      </View>
    </InsightsSection>
  );
}
