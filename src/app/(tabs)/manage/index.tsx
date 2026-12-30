import Constants from "expo-constants";
import { useRouter, useScrollToTop } from "expo-router";
import { useRef, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import {
  categoriesRowCaption,
  cycleRowCaption,
  incomeBudgetRowCaption,
  incomeBudgetTitle,
} from "@/components/settings/labels";
import { goalsRowCaption } from "@/components/goals/labels";
import { ledgersRowCaption } from "@/components/ledgers/labels";
import {
  SETTINGS_HREF,
  SettingsButton,
  SettingsLinkRow,
} from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
  resetReviewPrompt,
  resetSeenAnnouncements,
  useCategories,
  useCycleIncomes,
  useGoals,
  useLedgers,
  useLedgerView,
  useSampleExpenseCount,
  useSampleHistoryCount,
  useCycleRepeat,
  useToday,
} from "@/data";
import { requestStoreReview } from "@/lib/store-review";
import { showSnackbar } from "@/stores/snackbar.store";

/** Preview builds (Play internal app sharing) get the rating prompt tools, to test Play's sheet. */
const PREVIEW = Constants.expoConfig?.extra?.appVariant === "preview";

/**
 * Manage: the money setup the user creates and edits (Ledgers, Cycle, Income & budget, Goals,
 * Categories), one row each with a summary of where it stands, and Export (a cycle as a PDF). The gear opens Settings
 * (backup, about) inside this tab.
 */
export default function Manage() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const repeat = useCycleRepeat(today);
  const thisCycle = useCycleIncomes(null, today);
  // Cycle and Income & budget only show what the active ledger tracks; its dates with Cycles
  // off are changed on Ledgers.
  const view = useLedgerView();
  const usesCycles = view.period === "cycles";
  const moneyTitle = incomeBudgetTitle(view);
  const categories = useCategories();
  const hiddenCount = categories.filter((c) => c.isHidden).length;
  const ledgers = useLedgers(today);
  const goals = useGoals(today);
  const achievedGoals = goals.filter((view) => view.achievedOn).length;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center justify-between">
          <Text variant="title" role="heading">
            Manage
          </Text>
          <SettingsButton onPress={() => router.navigate(SETTINGS_HREF)} />
        </View>

        <Card variant="list">
          <SettingsLinkRow
            icon="ledgers"
            hue="cyan"
            title="Ledgers"
            subtitle={ledgersRowCaption(ledgers)}
            onPress={() => router.navigate("/ledgers")}
          />
          <ListDivider className="ml-[60px]" />
          {usesCycles ? (
            <>
              <SettingsLinkRow
                icon="cycle"
                hue="blue"
                title="Cycle"
                subtitle={cycleRowCaption(thisCycle?.cycle, repeat)}
                onPress={() => router.navigate("/settings/cycle")}
              />
              <ListDivider className="ml-[60px]" />
            </>
          ) : null}
          {moneyTitle ? (
            <>
              <SettingsLinkRow
                icon="income"
                hue="teal"
                title={moneyTitle}
                subtitle={incomeBudgetRowCaption(
                  thisCycle?.totalPaise ?? 0,
                  thisCycle?.cycle.budgetPaise ?? null,
                  view,
                )}
                onPress={() => router.navigate("/settings/income-budget")}
              />
              <ListDivider className="ml-[60px]" />
            </>
          ) : null}
          <SettingsLinkRow
            icon="goals"
            hue="violet"
            title="Goals"
            subtitle={goalsRowCaption(
              goals.length - achievedGoals,
              achievedGoals,
            )}
            onPress={() => router.navigate("/goals")}
          />
          <ListDivider className="ml-[60px]" />
          <SettingsLinkRow
            icon="categories"
            hue="orange"
            title="Categories"
            subtitle={categoriesRowCaption(categories.length, hiddenCount)}
            onPress={() => router.navigate("/settings/categories")}
          />
          <ListDivider className="ml-[60px]" />
          <SettingsLinkRow
            icon="export"
            hue="pink"
            title="Export"
            subtitle={
              usesCycles ? "Save a cycle as a PDF" : "Save this ledger as a PDF"
            }
            onPress={() => router.navigate("/settings/export")}
          />
        </Card>

        {__DEV__ ? <DevTools /> : null}
        {__DEV__ || PREVIEW ? <ReviewPromptTools /> : null}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}

/**
 * Dev only: sample data (expenses, or earlier cycles with income and spending for the cycle
 * history) that can be taken out again, and a reset of the announcements seen.
 */
function DevTools() {
  const today = useToday();
  const count = useSampleExpenseCount();
  const historyCount = useSampleHistoryCount();
  return (
    <View className="mt-4 gap-2">
      <ListSectionLabel>Developer</ListSectionLabel>
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          const added = addSampleExpenses(today);
          showSnackbar({
            message: `Added ${added} sample expenses`,
            tone: "success",
          });
        }}
      >
        Add sample expenses
      </Button>
      {count > 0 ? (
        <Button
          variant="destructiveSoft"
          size="action"
          onPress={() => {
            const removed = removeSampleExpenses();
            showSnackbar({
              message: `Removed ${removed} sample expenses`,
              tone: "success",
              icon: "delete",
            });
          }}
        >
          {`Remove ${count} sample expenses`}
        </Button>
      ) : null}
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          const added = addSampleHistory();
          showSnackbar({
            message: `Added ${added} earlier cycles`,
            tone: "success",
          });
        }}
      >
        Add sample history
      </Button>
      {historyCount > 0 ? (
        <Button
          variant="destructiveSoft"
          size="action"
          onPress={() => {
            const removed = removeSampleHistory();
            showSnackbar({
              message: `Removed ${removed} sample cycles`,
              tone: "success",
              icon: "delete",
            });
          }}
        >
          {`Remove ${historyCount} sample cycles`}
        </Button>
      ) : null}
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          resetSeenAnnouncements();
          showSnackbar({
            message: "Announcements reset: open Home to see them",
            tone: "success",
          });
        }}
      >
        Reset announcements
      </Button>
    </View>
  );
}

/**
 * Dev and preview only: the Google Play rating prompt. Play's sheet only shows in a build
 * installed from Play (internal app sharing has no quota), so test it in a preview build.
 */
function ReviewPromptTools() {
  return (
    <View className="mt-4 gap-2">
      <ListSectionLabel>Rating prompt</ListSectionLabel>
      <Button
        variant="tonal"
        size="action"
        onPress={() => void requestStoreReview()}
      >
        Ask for review now
      </Button>
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          resetReviewPrompt();
          showSnackbar({ message: "Review prompt reset", tone: "success" });
        }}
      >
        Reset review prompt
      </Button>
    </View>
  );
}
