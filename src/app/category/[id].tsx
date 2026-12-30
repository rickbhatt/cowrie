import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CategoryAmountCard,
  CategoryExpenses,
  CategoryHeading,
} from "@/components/category/category-detail";
import { BackButton } from "@/components/income/income-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { periodLabel } from "@/components/ledgers/labels";
import { useCategoryDetail, useLedgerView, useToday } from "@/data";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

/**
 * Category drill-down (canvas CategoryDetail): one category in the cycle picked on Insights.
 * Its amount, share of spending and income, the change against the previous cycle, a bar
 * per cycle for up to six cycles, and this cycle's expenses.
 */
export default function CategoryDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const detail = useCategoryDetail(id ?? "", selectedCycleId, today);
  const view = useLedgerView();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/insights");
  };

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (detail === undefined) return <View className="flex-1 bg-background" />;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center gap-3">
          <BackButton onPress={goBack} />
          {detail ? (
            <Text className="flex-1 text-center text-[15px] font-bold text-muted-foreground tabular-nums">
              {periodLabel(detail.cycle)}
            </Text>
          ) : (
            <View className="flex-1" />
          )}
          <View className="w-11" />
        </View>

        {detail ? (
          <>
            <CategoryHeading detail={detail} view={view} />
            <CategoryAmountCard detail={detail} view={view} />
            <CategoryExpenses detail={detail} view={view} today={today} />
          </>
        ) : (
          <View className="flex-1 justify-center">
            <EmptyState
              title="Category not found"
              description="It may have been removed."
              actionLabel="Back to Insights"
              onAction={goBack}
            />
          </View>
        )}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}
