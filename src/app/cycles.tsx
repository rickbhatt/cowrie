import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  HistoryCycleRow,
  HistorySpendingCycleRow,
  HistorySpendingRow,
  HistoryTotalsRow,
} from "@/components/cycles/cycle-history";
import { BackButton } from "@/components/income/income-list";
import { Text } from "@/components/ui/text";
import { useCycleHistory, useLedgerView, useToday } from "@/data";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { CycleListItem } from "@/types";

/**
 * Cycle history (canvas CycleHistory): every cycle so far, newest first, with its savings,
 * spending and income, under the savings rate and total saved across finished cycles. With
 * Income off, only what each cycle spent.
 * Tapping a cycle opens Insights for it. Opened from Insights.
 */
export default function CycleHistoryScreen() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const today = useToday();
  const history = useCycleHistory(today);
  // With Income off there are no savings to show, only spending.
  const showsSavings = useLedgerView().history === "savings";
  const largestPaise = Math.max(0, ...history.cycles.map((c) => c.spentPaise));
  const select = useSelectedCycleStore((s) => s.select);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/insights");
  };

  const open = (item: CycleListItem) => {
    // The current cycle follows today, as the cycle picker does.
    select(item.isCurrent ? null : item.cycle.id);
    router.navigate("/insights");
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="h-[52px] flex-row items-center justify-between">
          <BackButton onPress={goBack} />
          <Text
            accessibilityRole="header"
            className="text-[17px] font-extrabold"
          >
            Cycle history
          </Text>
          <View className="w-11" />
        </View>

        {showsSavings ? (
          <HistoryTotalsRow totals={history.totals} />
        ) : (
          <HistorySpendingRow spending={history.spending} />
        )}

        <View className="gap-2">
          {history.cycles.map((item) =>
            showsSavings ? (
              <HistoryCycleRow
                key={item.cycle.id}
                item={item}
                onPress={() => open(item)}
              />
            ) : (
              <HistorySpendingCycleRow
                key={item.cycle.id}
                item={item}
                largestPaise={largestPaise}
                onPress={() => open(item)}
              />
            ),
          )}
        </View>
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}
