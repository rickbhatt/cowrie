import { useIsFocused, useRouter, useScrollToTop } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CycleSwitcher } from "@/components/cycles/cycle-switcher";
import { CategoryDonut } from "@/components/insights/category-donut";
import { CycleTrendChart } from "@/components/insights/cycle-trend-chart";
import { DailySpendingChart } from "@/components/insights/daily-spending-chart";
import { InsightsSummary } from "@/components/insights/insights-summary";
import { PaymentSplit } from "@/components/insights/payment-split";
import { TopExpenses } from "@/components/insights/top-expenses";
import { periodLabel } from "@/components/ledgers/labels";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useScrollReveal } from "@/components/ui/scroll-reveal";
import { Text } from "@/components/ui/text";
import { useCycleInsights, useLedgerView, useToday } from "@/data";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense, openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

export default function Insights() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const insights = useCycleInsights(selectedCycleId, today);
  const view = useLedgerView();
  // The donut and trend sit below the fold: they sweep / draw when scrolled into view (the
  // tab bar covers the bottom), again on each visit to the tab and for each cycle.
  const focused = useIsFocused();
  const [visits, setVisits] = useState(0);
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (!focused) setVisits((n) => n + 1);
  }
  const playKey = `${visits}:${insights?.cycle.id ?? ""}`;
  const reveal = useScrollReveal({
    bottomInset: tabBarHeight,
    active: focused,
    resetKey: playKey,
  });

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (!insights) return <View className="flex-1 bg-background" />;

  const { cycle, summary } = insights;
  const finished = summary.status === "finished";
  const hasCycles = view.period === "cycles";
  const addIncome = finished ? undefined : () => openAddIncome();

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        ref={scrollRef}
        {...reveal.scrollProps}
        className="flex-1"
        contentContainerClassName="gap-3 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center justify-between">
          <Text variant="title" className="tracking-[-1px]">
            Insights
          </Text>
          <CycleSwitcher
            dates={periodLabel(cycle)}
            onPress={hasCycles ? openCyclePicker : undefined}
          />
        </View>

        <InsightsSummary
          insights={insights}
          view={view}
          onAddIncome={() => openAddIncome()}
          onGoalsPress={() => router.navigate("/goals")}
        />

        {insights.expenseCount > 0 ? (
          <>
            {/* Pace first (it follows the summary), then the longer category breakdown. */}
            <DailySpendingChart
              daily={insights.daily}
              projection={summary.projection}
            />
            <View onLayout={reveal.track("donut")}>
              <CategoryDonut
                play={reveal.seen("donut")}
                playKey={playKey}
                categories={insights.categories}
                spentPaise={summary.spentPaise}
                incomePaise={summary.incomePaise}
                bases={view.insights.categoryBases}
                onAddIncome={addIncome}
                onCategoryPress={(id) =>
                  router.navigate({ pathname: "/category/[id]", params: { id } })
                }
              />
            </View>
          </>
        ) : (
          <Card className="py-8">
            {/* Sized to its content: EmptyState's flex-1 collapses to 0 inside a card in a ScrollView. */}
            <EmptyState
              className="flex-none"
              title={hasCycles ? "Nothing spent this cycle" : "Nothing spent yet"}
              description={`Charts and breakdowns appear once ${hasCycles ? "this cycle" : "this ledger"} has expenses.`}
              actionLabel={finished ? undefined : "Add expense"}
              onAction={openAddExpense}
            />
          </Card>
        )}

        {view.insights.sections.includes("trend") &&
        insights.trend.length > 1 ? (
          <View onLayout={reveal.track("trend")}>
            <CycleTrendChart
              play={reveal.seen("trend")}
              playKey={playKey}
              points={insights.trend}
              showsIncome={view.insights.trendShowsIncome}
              onViewAll={() => router.navigate("/cycles")}
            />
          </View>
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
