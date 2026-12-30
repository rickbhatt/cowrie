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
import { headerSubtitle } from "@/components/home/labels";
import { NoExpensesCard } from "@/components/home/no-expenses-card";
import { PinnedGoalCard } from "@/components/home/pinned-goal-card";
import { RecentExpenses } from "@/components/home/recent-expenses";
import { periodLabel } from "@/components/ledgers/labels";
import { LedgerSwitcherSheet } from "@/components/ledgers/ledger-switcher-sheet";
import { useReviewPrompt } from "@/components/review/review-prompt";
import { SummaryCard } from "@/components/home/summary-card";
import { SummaryStats } from "@/components/home/summary-stats";
import { TopCategories } from "@/components/home/top-categories";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import {
  useActiveLedger,
  useCycleOverview,
  useLedgerView,
  useLedgers,
  usePinnedGoal,
  useToday,
} from "@/data";
import { LEDGER_FADE_MS } from "@/lib/motion";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense, openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { CycleOverview, LedgerView } from "@/types";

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
  const view = useLedgerView();
  const ledgers = useLedgers(today);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  useReviewPrompt();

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
                subtitle={overview ? headerSubtitle(view.period, overview) : ""}
                onCyclePress={
                  view.period === "cycles" ? openCyclePicker : undefined
                }
                ledger={ledgers.length > 1 ? ledger : null}
                onLedgerPress={() => setSwitcherOpen(true)}
              />
            ) : null}
            {overview ? (
              <HomeContent
                overview={overview}
                view={view}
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
      {overview && view.tracksBudget ? (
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
  view,
  onBudgetPress,
}: {
  overview: CycleOverview;
  view: LedgerView;
  onBudgetPress: () => void;
}) {
  const router = useRouter();
  const today = useToday();
  const pinnedGoal = usePinnedGoal(today);
  const { summary, expenses } = overview;
  const hasExpenses = expenses.length > 0;
  const isEmpty = summary.incomePaise === 0 && !hasExpenses;

  return (
    <>
      <SummaryStats
        metrics={view.home.cards}
        overview={overview}
        onIncomePress={() => router.navigate("/income")}
        onBudgetPress={onBudgetPress}
      />

      <SummaryCard
        overview={overview}
        view={view}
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
