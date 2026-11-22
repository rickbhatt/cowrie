import { View } from "react-native";
import Animated from "react-native-reanimated";

import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import type { ExpenseWithCategory } from "@/data";
import type { CalendarDate } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import { collapseOut } from "@/lib/motion";
import { openExpenseDetail } from "@/stores/entry-sheet.store";

import { expenseMeta } from "./labels";
import { SectionHeader } from "./top-categories";

/** How many expenses the Recent card shows. */
export const RECENT_COUNT = 5;

/**
 * The newest expenses of the cycle, with "See all" to the Expenses tab. A row opens the
 * expense's details (Edit · Delete).
 */
export function RecentExpenses({
  expenses,
  today,
  onSeeAll,
}: {
  /** Newest first; the first five are shown. */
  expenses: readonly ExpenseWithCategory[];
  today: CalendarDate;
  onSeeAll: () => void;
}) {
  return (
    <View className="mt-1 gap-1">
      <SectionHeader
        title="Recent"
        linkLabel="See all"
        onLinkPress={onSeeAll}
        className="px-1 pb-1"
      />
      <Card variant="list" className="rounded-[22px]">
        {expenses.slice(0, RECENT_COUNT).map((expense) => (
          <Animated.View
            key={expense.id}
            exiting={collapseOut}
            className="overflow-hidden"
          >
            <ListRow
              title={expense.note || expense.category.name}
              subtitle={expenseMeta(expense.date, today, expense.paymentMethod)}
              amount={formatINR(expense.amountPaise)}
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
        ))}
      </Card>
    </View>
  );
}
