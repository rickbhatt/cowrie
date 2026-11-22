/*
 * The data layer. Screens import data from here only, never from `@/db` or drizzle:
 * plain functions for writes (and one-off reads), hooks for live reads. Every write runs
 * in a transaction and refreshes the hooks that read the tables it touched.
 *
 * Soft-deleted rows never appear unless a query asks with `includeDeleted`.
 */
export {
  addCategory,
  deleteCategory,
  getCategory,
  getRecentCategoryIds,
  listCategories,
  reorderCategories,
  restoreCategory,
  updateCategory,
  useCategories,
  useCategory,
  useRecentCategoryIds,
  type Category,
  type CategoryChanges,
  type CategoryInput,
  type CategoryQuery,
} from "./categories";
export {
  getCategoryDetail,
  useCategoryDetail,
  type CategoryDetail,
} from "./category-detail";
export {
  getCycleExpenses,
  useCycleExpenses,
  type CycleExpenses,
} from "./cycle-expenses";
export {
  getCycleIncomes,
  useCycleIncomes,
  type CycleIncomes,
} from "./cycle-incomes";
export {
  getCycleInsights,
  TREND_CYCLES,
  useCycleInsights,
  type CycleInsights,
} from "./cycle-insights";
export { useCycleKeeper } from "./cycle-keeper";
export {
  getCycleHistory,
  getCycleList,
  useCycleHistory,
  useCycleList,
  type CycleHistory,
  type CycleListItem,
} from "./cycle-list";
export {
  getCycleOverview,
  useCycleOverview,
  type CategorySpending,
  type CycleOverview,
} from "./cycle-overview";
export {
  changeCycleEnd,
  ensureCycles,
  getCycle,
  getCycleForDate,
  getCycleRepeat,
  listCycles,
  needsFirstCycle,
  setCycleBudget,
  startFirstCycle,
  useCurrentCycle,
  useCycle,
  useCycleRepeat,
  useCycles,
  useNeedsFirstCycle,
  type Cycle,
  type CycleEndChange,
  type CycleRange,
  type CycleRepeat,
  type FirstCycle,
} from "./cycles";
export { setDatabase } from "./database";
export { NotFoundError } from "./errors";
export {
  addExpense,
  deleteExpense,
  deleteExpenses,
  getExpense,
  listExpenses,
  restoreExpense,
  sumExpenses,
  updateExpense,
  useExpense,
  useExpenses,
  useExpenseTotal,
  type ExpenseInput,
  type ExpenseQuery,
  type ExpenseWithCategory,
} from "./expenses";
export {
  addIncome,
  deleteIncome,
  getIncome,
  listIncomes,
  restoreIncome,
  sumIncomes,
  updateIncome,
  useIncome,
  useIncomes,
  useIncomeTotal,
  type Income,
  type IncomeInput,
  type IncomeQuery,
} from "./incomes";
export { getActiveLedger, useActiveLedger, type Ledger } from "./ledgers";
export {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
  useSampleExpenseCount,
  useSampleHistoryCount,
} from "./sample-data";
export {
  getDefaultBudget,
  getThemePreference,
  setDefaultBudget,
  setThemePreference,
  useDefaultBudget,
  useThemePreference,
  type ThemePreference,
} from "./settings";
export { useToday } from "./today";
