import Constants from "expo-constants";
import { useRouter, useScrollToTop } from "expo-router";
import { useRef, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import {
  backupRowCaption,
  categoriesRowCaption,
  cycleRowCaption,
  incomeBudgetRowCaption,
  THEME_LABELS,
  versionLabel,
} from "@/components/settings/labels";
import { goalsRowCaption } from "@/components/goals/labels";
import { SettingsLinkRow } from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
  useCategories,
  useDriveBackup,
  useCycleIncomes,
  useDarkModeEnabled,
  useGoals,
  useSampleExpenseCount,
  useSampleHistoryCount,
  useThemePreference,
  useCycleRepeat,
  useToday,
} from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";

const VERSION = versionLabel(Constants.expoConfig?.version);

/**
 * Settings: one row per section, each with a summary of where it stands, opening the
 * section's own screen (Cycle, Income & budget, Goals, Categories, Appearance, Backup &
 * restore, About).
 */
export default function Settings() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const repeat = useCycleRepeat(today);
  const thisCycle = useCycleIncomes(null, today);
  const categories = useCategories();
  const theme = useThemePreference();
  const darkModeEnabled = useDarkModeEnabled();
  const backup = useDriveBackup();
  const hiddenCount = categories.filter((c) => c.isHidden).length;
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
        <View className="min-h-[52px] justify-center">
          <Text variant="title">Settings</Text>
        </View>

        <Card variant="list">
          <SettingsLinkRow
            icon="cycle"
            hue="blue"
            title="Cycle"
            subtitle={cycleRowCaption(thisCycle?.cycle, repeat)}
            onPress={() => router.navigate("/settings/cycle")}
          />
          <ListDivider className="ml-[60px]" />
          <SettingsLinkRow
            icon="income"
            hue="teal"
            title="Income & budget"
            subtitle={incomeBudgetRowCaption(
              thisCycle?.totalPaise ?? 0,
              thisCycle?.cycle.budgetPaise ?? null,
            )}
            onPress={() => router.navigate("/settings/income-budget")}
          />
          <ListDivider className="ml-[60px]" />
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
        </Card>

        <Card variant="list">
          {/* Light-only while the dark_mode flag is off, so there's nothing to choose. */}
          {darkModeEnabled ? (
            <>
              <SettingsLinkRow
                icon="appearance"
                hue="violet"
                title="Appearance"
                subtitle={THEME_LABELS[theme]}
                onPress={() => router.navigate("/settings/appearance")}
              />
              <ListDivider className="ml-[60px]" />
            </>
          ) : null}
          <SettingsLinkRow
            icon="backup"
            hue="amber"
            title="Backup & restore"
            subtitle={backupRowCaption(backup, new Date())}
            onPress={() => router.navigate("/settings/backup")}
          />
          <ListDivider className="ml-[60px]" />
          <SettingsLinkRow
            icon="about"
            hue="indigo"
            title="About"
            value={VERSION}
            onPress={() => router.navigate("/settings/about")}
          />
        </Card>

        {__DEV__ ? <DevTools /> : null}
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
 * history) that can be taken out again.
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
    </View>
  );
}
