import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CycleSwitcher } from "@/components/cycles/cycle-switcher";
import {
  ADD_INCOME_BAR_HEIGHT,
  AddIncomeBar,
  BackButton,
  IncomeEmpty,
  IncomeEntries,
  IncomeTotalCard,
} from "@/components/income/income-list";
import { Text } from "@/components/ui/text";
import { periodLabel } from "@/components/ledgers/labels";
import { useCycleIncomes, useLedgerView, useToday } from "@/data";
import { cycleStatus } from "@/domain/analytics";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddIncome } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

/**
 * Income (canvas Income, IncomeEmpty): the picked cycle's total and its incomes, oldest first,
 * with Add income pinned at the foot. Opened from Home's Income button and Income stat card.
 */
export default function IncomeScreen() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const data = useCycleIncomes(selectedCycleId, today);
  const { period, tracksIncome } = useLedgerView();
  const usesCycles = period === "cycles";

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (!data) return <View className="flex-1 bg-background" />;

  const { cycle, incomes, totalPaise } = data;
  const finished = cycleStatus(cycle, today) === "finished";
  // A finished cycle's missed income goes on its first day; otherwise it's today's.
  const addIncome = () =>
    openAddIncome(finished ? { date: cycle.startDate } : undefined);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow gap-3 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom:
            bottom + (tracksIncome ? ADD_INCOME_BAR_HEIGHT : 0) + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="h-[52px] flex-row items-center gap-3">
          <BackButton onPress={goBack} />
          <Text
            role="heading"
            className="flex-1 text-center text-[19px] font-extrabold"
            numberOfLines={1}
          >
            Income
          </Text>
          <CycleSwitcher
            dates={periodLabel(cycle)}
            onPress={usesCycles ? openCyclePicker : undefined}
          />
        </View>

        {incomes.length > 0 ? (
          <>
            <IncomeTotalCard totalPaise={totalPaise} usesCycles={usesCycles} />
            <IncomeEntries incomes={incomes} />
          </>
        ) : (
          <IncomeEmpty finished={finished} usesCycles={usesCycles} />
        )}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
      {tracksIncome ? <AddIncomeBar onPress={addIncome} /> : null}
    </View>
  );
}
