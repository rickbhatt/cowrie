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
  updateCategory,
  useCategories,
  useCategory,
  useRecentCategoryIds,
} from "./categories";
export { applyRestore, cancelRestore, takeRestoreNotice } from "./backup";
export { getCategoryDetail, useCategoryDetail } from "./category-detail";
export { getCycleExpenses, useCycleExpenses } from "./cycle-expenses";
export { getCycleIncomes, useCycleIncomes } from "./cycle-incomes";
export {
  getCycleInsights,
  TREND_CYCLES,
  useCycleInsights,
} from "./cycle-insights";
export { getCycleReport, useCycleReport } from "./cycle-report";
export { useCycleCloseKeeper } from "./cycle-close-keeper";
export { useCycleKeeper } from "./cycle-keeper";
export { useGoalReachedKeeper } from "./goal-reached-keeper";
export {
  getCycleHistory,
  getCycleList,
  useCycleHistory,
  useCycleList,
  useExportCycles,
} from "./cycle-list";
export { getCycleOverview, useCycleOverview } from "./cycle-overview";
export {
  changeCycleEnd,
  changePeriodEnd,
  ensureCycles,
  getCycle,
  getCycleForDate,
  getCycleRepeat,
  getEarliestEntryDate,
  getPeriod,
  listCycles,
  needsFirstCycle,
  setCycleBudget,
  startFirstCycle,
  useCurrentCycle,
  useCycle,
  useCycleRepeat,
  useCycles,
  useEarliestEntryDate,
  useNeedsFirstCycle,
} from "./cycles";
export {
  setAccountServer,
  setBackupCloud,
  setBackupFiles,
  setDatabase,
  setSyncServer,
} from "./database";
export {
  autoBackupIfDue,
  checkDriveAfterConnect,
  connectGoogleAccount,
  deleteDriveBackup,
  deleteGoogleAccount,
  disconnectGoogleAccount,
  findDriveBackup,
  getDriveBackupState,
  getGoogleAccount,
  markInterruptedBackup,
  prepareDriveRestore,
  runBackup,
  setAutoBackup,
  skipDriveBackup,
  useAutoBackup,
  useDriveBackup,
  useGoogleAccount,
  waitForBackup,
} from "./drive-backup";
export { BackupError, InviteError, NotFoundError } from "./errors";
export {
  canShare,
  createInvite,
  dismissRemovedFromLedger,
  joinLedger,
  leaveLedger,
  previewInvite,
  removeMember,
  useCanShare,
  useRemovedFromLedger,
} from "./invites";
export { usePlusActive } from "./plus";
export {
  addExpense,
  deleteExpense,
  deleteExpenses,
  getExpense,
  listExpenses,
  moveCategoryExpenses,
  restoreExpense,
  sumExpenses,
  updateExpense,
  useCategoryExpenseCount,
  useExpense,
  useExpenseExists,
  useExpenses,
  useExpenseTotal,
} from "./expenses";
export {
  addGoal,
  addGoalEntry,
  clearGoalCycleAmount,
  deleteGoal,
  deleteGoals,
  deleteGoalEntry,
  getGoal,
  getGoals,
  getPinnedGoal,
  markGoalAchieved,
  markGoalsTargetReached,
  pinGoal,
  reorderGoals,
  setGoalCycleAmount,
  unmarkGoalAchieved,
  unpinGoal,
  updateGoal,
  updateGoalEntry,
  useGoal,
  useGoals,
  useNewlyReachedGoals,
  usePinnedGoal,
} from "./goals";
export {
  addIncome,
  deleteIncome,
  getIncome,
  listIncomes,
  restoreIncome,
  sumIncomes,
  updateIncome,
  useIncome,
  useIncomeExists,
  useIncomes,
  useIncomeTotal,
} from "./incomes";
export {
  createLedger,
  deleteLedger,
  setActiveLedger,
  updateLedger,
} from "./ledger-edits";
export { listLedgers, useLedgers } from "./ledger-list";
export { setLedgerSwitches } from "./ledger-switches";
export {
  getActiveLedger,
  getLedgerView,
  useActiveLedger,
  useLedgerView,
} from "./ledgers";
export { sendFeedback } from "./feedback";
export {
  getReviewPromptState,
  recordReviewPromptAsked,
  resetReviewPrompt,
  takeSavedCycleMoment,
} from "./review-prompt";
export {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
  useSampleExpenseCount,
  useSampleHistoryCount,
} from "./sample-data";
export {
  effectiveThemePreference,
  getDarkModeEnabled,
  getDeclinedUpdateVersion,
  getDefaultBudget,
  getExportFolder,
  getGoalsInfoSeen,
  getSeenAnnouncements,
  getThemePreference,
  markAnnouncementsSeen,
  markGoalsInfoSeen,
  resetSeenAnnouncements,
  setCycleCloseNotice,
  setDeclinedUpdateVersion,
  setDefaultBudget,
  setExportFolder,
  setShakeForHelp,
  setThemePreference,
  useCycleCloseNotice,
  useDarkModeEnabled,
  useDefaultBudget,
  useSeenAnnouncements,
  useShakeForHelp,
  useThemePreference,
} from "./settings";
export { onMemberJoined, shareLedger, syncNow } from "./sync";
export { useSync } from "./sync-keeper";
export { useToday } from "./today";
