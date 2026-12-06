import { useRouter, useScrollToTop } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnnouncementSheet } from "@/components/announcements/announcement-sheet";
import { BudgetSheet } from "@/components/budget/budget-sheet";
import { HomeHeader } from "@/components/home/home-header";
import { daysLeftLabel, leftLabel, money } from "@/components/home/labels";
import { NoExpensesCard } from "@/components/home/no-expenses-card";
import { PinnedGoalCard } from "@/components/home/pinned-goal-card";
import { RecentExpenses } from "@/components/home/recent-expenses";
import { useReviewPrompt } from "@/components/review/review-prompt";
import { SummaryCard } from "@/components/home/summary-card";
import { TopCategories } from "@/components/home/top-categories";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { StatCard } from "@/components/ui/card";
import { useCycleOverview, usePinnedGoal, useToday } from "@/data";
import { formatDateRange } from "@/domain/dates";
import { useTween } from "@/lib/use-tween";
import { cn } from "@/lib/utils";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense, openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

export default function Home() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const overview = useCycleOverview(selectedCycleId, today);
  const pinnedGoal = usePinnedGoal(today);
  const [budgetOpen, setBudgetOpen] = useState(false);
  useReviewPrompt();
  // Canvas: the amounts count up on first load and when switching cycles.
  const countKey = overview?.cycle.id;
  const income = useTween(overview?.summary.incomePaise ?? 0, {
    resetKey: countKey,
  });
  const spent = useTween(overview?.summary.spentPaise ?? 0, {
    resetKey: countKey,
  });
  const left = useTween(overview?.summary.leftPaise ?? 0, {
    resetKey: countKey,
  });

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (!overview) return <View className="flex-1 bg-background" />;

  const { cycle, summary, progress, expenses } = overview;
  const running = summary.status !== "finished";
  const hasIncome = summary.incomePaise > 0;
  const hasExpenses = expenses.length > 0;
  const isEmpty = !hasIncome && !hasExpenses;
  const openIncome = () => router.navigate("/income");

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-3 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <HomeHeader
          dates={formatDateRange(cycle.startDate, cycle.endDate)}
          subtitle={daysLeftLabel(summary.status, progress.daysLeftWithToday)}
          onCyclePress={openCyclePicker}
        />

        <View className="flex-row gap-2">
          <StatCard
            label="Income"
            value={money(Math.round(income))}
            valueClassName={hasIncome ? undefined : "text-subtle"}
            onPress={openIncome}
            className={cn(
              running && !hasIncome && "border-dashed border-border-strong",
            )}
          />
          <StatCard
            label="Spent"
            value={money(Math.round(spent))}
            valueClassName={hasExpenses ? undefined : "text-subtle"}
          />
          <StatCard
            label={leftLabel(summary.status)}
            value={summary.leftPaise === null ? "—" : money(Math.round(left))}
            valueClassName={
              summary.leftPaise === null
                ? "text-subtle"
                : summary.leftPaise < 0
                  ? "text-destructive"
                  : "text-success"
            }
          />
        </View>

        <SummaryCard
          overview={overview}
          onAddIncome={(amountPaise) =>
            openAddIncome(
              amountPaise === undefined ? undefined : { amountPaise },
            )
          }
          onBudgetPress={() => setBudgetOpen(true)}
          showBudget={!isEmpty}
        />

        {pinnedGoal ? (
          <PinnedGoalCard
            view={pinnedGoal}
            onPress={() =>
              router.navigate({
                pathname: "/goals/[id]",
                params: { id: pinnedGoal.goal.id },
              })
            }
          />
        ) : null}

        {hasExpenses ? (
          <>
            <TopCategories
              categories={overview.categories}
              onInsightsPress={() => router.navigate("/insights")}
            />
            <RecentExpenses
              expenses={expenses}
              today={today}
              onSeeAll={() => router.navigate("/expenses")}
            />
          </>
        ) : (
          <NoExpensesCard onAddExpense={openAddExpense} />
        )}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
      <BudgetSheet
        open={budgetOpen}
        target={{ kind: "cycle", overview }}
        onClose={() => setBudgetOpen(false)}
      />
      <AnnouncementSheet />
    </View>
  );
}
