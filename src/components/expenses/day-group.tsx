import { View } from "react-native";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";

import { DynamicIcon } from "@/components/dynamic-icon";
import { money } from "@/components/home/labels";
import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { formatDayHeading } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { collapseOut } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { openExpenseDetail } from "@/stores/entry-sheet.store";
import { useExpenseSelectionStore } from "@/stores/expense-selection.store";
import { ICONS } from "@/theme";
import type { CalendarDate, DayGroup, ExpenseWithCategory } from "@/types";

import { expenseRowText } from "./labels";

/**
 * One day of the Expenses list: "Today" and the day's total over a card of rows. A row opens
 * the expense's details (Edit · Delete); a deleted row folds away. Long-pressing a row starts
 * select mode: every row shows a check circle on its left, and a tap selects or unselects.
 */
export function ExpenseDayGroup({
  group,
  today,
}: {
  group: DayGroup<ExpenseWithCategory>;
  today: CalendarDate;
}) {
  const selected = useExpenseSelectionStore((s) => s.selected);
  const toggle = useExpenseSelectionStore((s) => s.toggle);
  const selecting = Object.keys(selected).length > 0;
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
      {/* The card's 4 px top/bottom padding moves into the first and last rows, so a
          selected row's tint reaches the card's rounded edge. Its corners follow the card's
          inner curve: `rounded-list` (16 px) minus the 1.5 px border. */}
      <Card variant="list" className="overflow-hidden py-0">
        {group.expenses.map((expense, index) => {
          const first = index === 0;
          const last = index === group.expenses.length - 1;
          const { title, subtitle } = expenseRowText(expense);
          const amount = formatINR(expense.amountPaise);
          const isSelected = expense.id in selected;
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
                  <>
                    {selecting ? <SelectCheck checked={isSelected} /> : null}
                    <CategoryTile
                      color={expense.category.color}
                      icon={expense.category.icon}
                    />
                  </>
                }
                chevron={!selecting}
                className={cn(
                  first && "rounded-t-[14.5px] pt-3.5",
                  last && "rounded-b-[14.5px] pb-3.5",
                  isSelected && "bg-selected-row",
                )}
                accessibilityLabel={
                  selecting
                    ? [
                        isSelected ? "Selected" : "Not selected",
                        title,
                        subtitle,
                        amount,
                      ].join(", ")
                    : undefined
                }
                onPress={() => {
                  if (!selecting) {
                    openExpenseDetail(expense.id);
                    return;
                  }
                  toggle(expense);
                }}
                onLongPress={() => {
                  triggerHaptic(selecting ? "selection" : "medium");
                  toggle(expense);
                }}
              />
            </Animated.View>
          );
        })}
      </Card>
    </View>
  );
}

/** The round check left of a row in select mode: an empty ring, or filled with a tick. */
function SelectCheck({ checked }: { checked: boolean }) {
  return (
    <Animated.View
      entering={ZoomIn.duration(150)}
      exiting={ZoomOut.duration(120)}
      className={cn(
        "size-6 items-center justify-center rounded-full",
        checked
          ? "border-[1.5px] border-brand bg-brand"
          : "border-[1.5px] border-border-strong",
      )}
    >
      {checked ? (
        <DynamicIcon
          {...ICONS.check}
          size={14}
          className="text-background"
        />
      ) : null}
    </Animated.View>
  );
}
