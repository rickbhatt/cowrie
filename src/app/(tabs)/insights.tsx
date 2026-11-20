import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CycleSwitcher } from "@/components/cycles/cycle-switcher";
import { CategoryDonut } from "@/components/insights/category-donut";
import { CycleTrendChart } from "@/components/insights/cycle-trend-chart";
import { DailySpendingChart } from "@/components/insights/daily-spending-chart";
import { InsightsSummary } from "@/components/insights/insights-summary";
import { PaymentSplit } from "@/components/insights/payment-split";
import { TopExpenses } from "@/components/insights/top-expenses";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { useCycleInsights, useToday } from "@/data";
import { formatDateRange } from "@/domain/dates";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense, openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

export default function Insights() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const insights = useCycleInsights(selectedCycleId, today);

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (!insights) return <View className="flex-1 bg-background" />;

  const { cycle, summary } = insights;
  const finished = summary.status === "finished";
  const addIncome = finished ? undefined : () => openAddIncome();

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center justify-between">
          <Text variant="title">Insights</Text>
          <CycleSwitcher
            dates={formatDateRange(cycle.startDate, cycle.endDate)}
            onPress={openCyclePicker}
          />
        </View>

        <InsightsSummary
          insights={insights}
          onAddIncome={() => openAddIncome()}
        />

        {insights.expenseCount > 0 ? (
          <>
            {/* Pace first (it follows the summary), then the longer category breakdown. */}
            <DailySpendingChart
              daily={insights.daily}
              projection={summary.projection}
            />
            <CategoryDonut
              categories={insights.categories}
              spentPaise={summary.spentPaise}
              incomePaise={summary.incomePaise}
              onAddIncome={addIncome}
              onCategoryPress={(id) =>
                router.push({ pathname: "/category/[id]", params: { id } })
              }
            />
          </>
        ) : (
          <Card className="py-8">
            <EmptyState
              title="Nothing spent this cycle"
              description="Charts and breakdowns appear once this cycle has expenses."
              actionLabel={finished ? undefined : "Add expense"}
              onAction={openAddExpense}
            />
          </Card>
        )}

        {insights.trend.length > 1 ? (
          <CycleTrendChart
            points={insights.trend}
            onViewAll={() => router.push("/cycles")}
          />
        ) : null}

        {insights.expenseCount > 0 ? (
          <>
            <PaymentSplit payments={insights.payments} />
            <TopExpenses expenses={insights.topExpenses} today={today} />
          </>
        ) : null}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}
