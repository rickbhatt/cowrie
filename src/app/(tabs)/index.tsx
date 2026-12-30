import { useRouter, useScrollToTop } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnnouncementSheet } from "@/components/announcements/announcement-sheet";
import { BudgetSheet } from "@/components/budget/budget-sheet";
import { HomeHeader } from "@/components/home/home-header";
import { daysLeftLabel, leftLabel, money } from "@/components/home/labels";
import { NoExpensesCard } from "@/components/home/no-expenses-card";
import { PinnedGoalCard } from "@/components/home/pinned-goal-card";
import { RecentExpenses } from "@/components/home/recent-expenses";
import { periodLabel } from "@/components/ledgers/labels";
import { LedgerSwitcherSheet } from "@/components/ledgers/ledger-switcher-sheet";
import { useReviewPrompt } from "@/components/review/review-prompt";
import { SummaryCard } from "@/components/home/summary-card";
import { TopCategories } from "@/components/home/top-categories";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { StatCard } from "@/components/ui/card";
import {
  useActiveLedger,
  useCycleOverview,
  useLedgers,
  usePinnedGoal,
  useToday,
} from "@/data";
import { LEDGER_FADE_MS } from "@/lib/motion";
import { useTween } from "@/lib/use-tween";
import { cn } from "@/lib/utils";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense, openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { CycleOverview } from "@/types";

export default function Home() {
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const overview = useCycleOverview(selectedCycleId, today);
  const ledger = useActiveLedger();
  const ledgers = useLedgers(today);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  useReviewPrompt();

  // An open-ended period has no overview yet, but keeps its dates and the way to switch back.
  const period =
    overview?.cycle ?? ledgers.find((l) => l.isActive)?.period ?? null;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Switching ledgers crossfades the header and everything under it; opening Home doesn't. */}
        <LayoutAnimationConfig skipEntering>
          <Animated.View
            key={ledger.id}
            entering={FadeIn.duration(LEDGER_FADE_MS)}
            exiting={FadeOut.duration(LEDGER_FADE_MS)}
            className="gap-3"
          >
            {period ? (
              <HomeHeader
                dates={periodLabel(period)}
                subtitle={
                  overview
                    ? daysLeftLabel(
                        overview.summary.status,
                        overview.progress.daysLeftWithToday,
                      )
                    : ""
                }
                onCyclePress={ledger.usesCycles ? openCyclePicker : undefined}
                ledger={ledgers.length > 1 ? ledger : null}
                onLedgerPress={() => setSwitcherOpen(true)}
              />
            ) : null}
            {overview ? (
              <HomeContent
                overview={overview}
                onBudgetPress={() => setBudgetOpen(true)}
              />
            ) : null}
          </Animated.View>
        </LayoutAnimationConfig>
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
      {overview ? (
        <BudgetSheet
          open={budgetOpen}
          target={{ kind: "cycle", overview }}
          onClose={() => setBudgetOpen(false)}
        />
      ) : null}
      <LedgerSwitcherSheet
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        ledgers={ledgers}
      />
      <AnnouncementSheet />
    </View>
  );
}

/** Home under its header: one cycle's figures, the pinned goal, categories and expenses. */
function HomeContent({
  overview,
  onBudgetPress,
}: {
  overview: CycleOverview;
  onBudgetPress: () => void;
}) {
  const router = useRouter();
  const today = useToday();
  const pinnedGoal = usePinnedGoal(today);
  // Canvas: the amounts count up on first load and when switching cycles.
  const { cycle, summary, expenses } = overview;
  const countKey = cycle.id;
  const income = useTween(summary.incomePaise, {
    resetKey: countKey,
  });
  const spent = useTween(summary.spentPaise, {
    resetKey: countKey,
  });
  const left = useTween(summary.leftPaise ?? 0, {
    resetKey: countKey,
  });

  const running = summary.status !== "finished";
  const hasIncome = summary.incomePaise > 0;
  const hasExpenses = expenses.length > 0;
  const isEmpty = !hasIncome && !hasExpenses;
  const openIncome = () => router.navigate("/income");

  return (
    <>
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
          openAddIncome(amountPaise === undefined ? undefined : { amountPaise })
        }
        onBudgetPress={onBudgetPress}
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
    </>
  );
}
