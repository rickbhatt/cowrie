import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { money } from "@/components/home/labels";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { collapseOut } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";
import type { Income } from "@/types";

import { IncomeMenu } from "./income-actions";
import {
  emptyIncomeDescription,
  incomeCountLabel,
  incomeRowText,
} from "./labels";

/** The pinned Add income bar's height above the bottom inset: 16 + 52 button + 16. */
export const ADD_INCOME_BAR_HEIGHT = 84;

/** The Income screen's back button: a 44 outlined square. */
export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card"
    >
      <DynamicIcon {...ICONS.back} size={20} className="text-foreground" />
    </StyledPressableScale>
  );
}

/** "Total income this cycle" ("Total income" with Cycles off) over the total (no Salary/Additional split: income has no type). */
export function IncomeTotalCard({
  totalPaise,
  usesCycles,
}: {
  totalPaise: number;
  usesCycles: boolean;
}) {
  const label = usesCycles ? "Total income this cycle" : "Total income";
  const total = money(totalPaise);
  return (
    <Card
      accessible
      accessibilityLabel={`${label}, ${total}`}
      className="gap-2 py-[22px]"
    >
      <Text className="text-sm font-bold text-muted-foreground">
        {label}
      </Text>
      <Text
        variant="amountXl"
        className="text-[44px] leading-[44px] tracking-[-1.6px]"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {total}
      </Text>
    </Card>
  );
}

/** "3 entries" over a card of income rows, oldest first, each with a ⋯ (Edit · Delete). */
export function IncomeEntries({ incomes }: { incomes: Income[] }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View className="gap-3">
      <Text className="px-1 pt-1.5 text-sm font-bold text-muted-foreground">
        {incomeCountLabel(incomes.length)}
      </Text>
      <Card variant="list" className="overflow-hidden py-0">
        {incomes.map((income, i) => {
          const { title, subtitle, amount } = incomeRowText(income);
          return (
            <Animated.View
              key={income.id}
              exiting={collapseOut}
              className={cn("overflow-hidden", i > 0 && "border-t border-hairline")}
            >
              {/* Income rows are roomier than expense rows: 12/8/12/16, 16 title, 17 amount. */}
              <ListRow
                title={title}
                subtitle={subtitle}
                amount={amount}
                className="py-3 pr-2 pl-4"
                titleClassName="text-base"
                subtitleClassName="text-[13px] font-medium"
                amountClassName="text-[17px] text-success"
                leading={
                  <IconTile
                    glyph={ICONS.income}
                    className="bg-success-soft"
                    iconClassName="text-success"
                  />
                }
                trailing={
                  <IncomeMenu
                    income={income}
                    bottomInset={bottom + ADD_INCOME_BAR_HEIGHT}
                  />
                }
              />
            </Animated.View>
          );
        })}
      </Card>
    </View>
  );
}

/** Income · Empty: a tilted wallet card, "No income added" and a line on why it matters. */
export function IncomeEmpty({
  finished,
  usesCycles,
}: {
  finished: boolean;
  usesCycles: boolean;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-3.5 px-4">
      <View className="h-24 w-28" aria-hidden>
        <View className="absolute top-3 left-2 h-[72px] w-24 -rotate-[8deg] rounded-list bg-success-soft" />
        <View className="absolute top-2.5 left-2 h-[72px] w-24 items-center justify-center rounded-list border-[1.5px] border-success-soft bg-card">
          <DynamicIcon {...ICONS.income} size={36} className="text-success" />
        </View>
      </View>
      <Text
        role="heading"
        className="mt-2 text-center text-[22px] font-extrabold tracking-[-0.4px]"
      >
        No income added
      </Text>
      <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
        {emptyIncomeDescription(finished, usesCycles)}
      </Text>
    </View>
  );
}

/** The pinned bar at the foot of the Income screen with its full-width Add income button. */
export function AddIncomeBar({ onPress }: { onPress: () => void }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      className="absolute inset-x-0 bottom-0 border-t border-hairline bg-background px-screen pt-4"
      style={{ paddingBottom: bottom + 16 }}
    >
      <Button size="action" onPress={onPress}>
        <DynamicIcon {...ICONS.add} size={20} />
        <Text className="text-[17px] font-bold">Add income</Text>
      </Button>
    </View>
  );
}
