import { useFocusEffect, useScrollToTop } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { BackHandler, FlatList, Pressable, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CycleSwitcher } from "@/components/cycles/cycle-switcher";
import { DynamicIcon } from "@/components/dynamic-icon";
import { ExpenseDayGroup } from "@/components/expenses/day-group";
import { ExpenseFilterBar } from "@/components/expenses/filter-bar";
import { ExpenseFilterSheets } from "@/components/expenses/filter-sheets";
import {
  emptyListDescription,
  expenseCountLabel,
} from "@/components/expenses/labels";
import {
  DeleteExpensesDialog,
  SelectModeHeader,
} from "@/components/expenses/selection";
import { money } from "@/components/home/labels";
import { periodLabel } from "@/components/ledgers/labels";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-input";
import {
  useCategories,
  useCycleExpenses,
  useLedgerView,
  useToday,
} from "@/data";
import { cycleStatus } from "@/domain/analytics";
import {
  filterExpenses,
  groupByDay,
  hasFilters,
  totalPaise,
} from "@/domain/expense-list";
import { SETTLE } from "@/lib/motion";
import { openCyclePicker } from "@/stores/cycle-picker.store";
import { openAddExpense } from "@/stores/entry-sheet.store";
import {
  useExpenseSelectionStore,
  useSelectedExpenseCount,
} from "@/stores/expense-selection.store";
import { useExpenseFiltersStore } from "@/stores/expense-filters.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { ICONS } from "@/theme";
import type { DayGroup, ExpenseWithCategory } from "@/types";

/** Space between the header pieces and between day groups (canvas: 14). */
const GAP = 14;

const NO_EXPENSES: ExpenseWithCategory[] = [];

export default function Expenses() {
  const { top } = useSafeAreaInsets();
  // Tapping this tab again while it's open scrolls back to the top.
  const listRef = useRef<FlatList<DayGroup<ExpenseWithCategory>>>(null);
  useScrollToTop(listRef);
  const tabBarHeight = useTabBarHeight();
  const today = useToday();
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const data = useCycleExpenses(selectedCycleId, today);
  const usesCycles = useLedgerView().period === "cycles";
  // Deleted ones too, so expenses in a since-deleted category can still be filtered.
  const allCategories = useCategories({ includeDeleted: true });
  const search = useExpenseFiltersStore((s) => s.search);
  const setSearch = useExpenseFiltersStore((s) => s.setSearch);
  const filters = useExpenseFiltersStore((s) => s.filters);
  const draft = useExpenseFiltersStore((s) => s.draft);
  const clearAll = useExpenseFiltersStore((s) => s.clearAll);
  const selecting = useSelectedExpenseCount() > 0;
  const clearSelection = useExpenseSelectionStore((s) => s.clear);
  const retainSelection = useExpenseSelectionStore((s) => s.retain);

  const expenses = data?.expenses ?? NO_EXPENSES;
  const shown = filterExpenses(expenses, search, filters);

  // Select mode only covers what's listed: search, filters or a delete elsewhere drop the rest.
  useEffect(() => retainSelection(shown), [retainSelection, shown]);
  // Another cycle, another tab: select mode ends.
  const cycleId = data?.cycle.id;
  useEffect(() => clearSelection(), [clearSelection, cycleId]);
  useFocusEffect(useCallback(() => clearSelection, [clearSelection]));
  // Android back leaves select mode instead of leaving the screen.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      clearSelection();
      return true;
    });
    return () => sub.remove();
  }, [selecting, clearSelection]);

  // Only for a moment on a new day, until the cycle keeper adds the new cycle.
  if (!data) return <View className="flex-1 bg-background" />;

  const { cycle } = data;
  const groups = groupByDay(shown);
  const narrowed = search.trim() !== "" || hasFilters(filters);

  // The Category filter offers the cycle's categories, plus any still chosen from another cycle.
  const usedIds = new Set(expenses.map((e) => e.categoryId));
  const filterCategories = allCategories.filter(
    (c) =>
      usedIds.has(c.id) ||
      filters.categoryIds.includes(c.id) ||
      draft.categoryIds.includes(c.id),
  );
  const chosenCategoryNames = allCategories
    .filter((c) => filters.categoryIds.includes(c.id))
    .map((c) => c.name);

  const header = (
    <View style={{ gap: GAP, paddingBottom: GAP }}>
      {selecting ? (
        <SelectModeHeader listed={shown} />
      ) : (
        <View className="min-h-[52px] flex-row items-center justify-between">
          <Text variant="title">Expenses</Text>
          <CycleSwitcher
            dates={periodLabel(cycle)}
            onPress={usesCycles ? openCyclePicker : undefined}
          />
        </View>
      )}
      <TextField
        size="lg"
        icon={ICONS.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Search notes, categories"
        accessibilityLabel="Search expenses"
        returnKeyType="search"
        autoCorrect={false}
        trailing={
          search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setSearch("")}
              hitSlop={10}
              className="active:opacity-60"
            >
              <DynamicIcon
                {...ICONS.close}
                size={18}
                className="text-muted-foreground"
              />
            </Pressable>
          ) : null
        }
      />
      {expenses.length > 0 ? (
        <>
          <ExpenseFilterBar
            filters={filters}
            categoryNames={chosenCategoryNames}
          />
          <View className="flex-row items-baseline justify-between px-1 pt-0.5">
            <Text className="text-[13px] font-bold text-muted-foreground">
              {expenseCountLabel(shown.length, narrowed)}
            </Text>
            <Text className="text-[22px] font-extrabold tracking-[-0.5px] tabular-nums">
              {money(totalPaise(shown))}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );

  const empty =
    expenses.length === 0 ? (
      <EmptyState
        title={usesCycles ? "Nothing spent this cycle" : "Nothing spent yet"}
        description={emptyListDescription(cycle.startDate, cycle.endDate)}
        actionLabel={
          cycleStatus(cycle, today) === "finished" ? undefined : "Add expense"
        }
        onAction={openAddExpense}
      />
    ) : (
      <EmptyState
        icon={ICONS.search}
        title="No matching expenses"
        description={`Nothing in this ${usesCycles ? "cycle" : "ledger"} matches your search and filters.`}
        actionLabel="Clear search and filters"
        actionIcon={null}
        onAction={clearAll}
      />
    );

  return (
    <View className="flex-1 bg-background">
      {/* Days below a deleted row slide up with its fold (and close a day that empties). */}
      <Animated.FlatList
        ref={listRef}
        data={groups}
        itemLayoutAnimation={SETTLE}
        keyExtractor={(group) => group.date}
        renderItem={({ item }) => (
          <ExpenseDayGroup group={item} today={today} />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerClassName="px-screen"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
      />
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
      <ExpenseFilterSheets
        categories={filterCategories}
        resultCount={filterExpenses(expenses, search, draft).length}
      />
      <DeleteExpensesDialog />
    </View>
  );
}

function Separator() {
  return <View style={{ height: GAP }} />;
}
