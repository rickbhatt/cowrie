import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Device-local key/value preferences (the local user, the active ledger, the theme override). Not synced, so no timestamps. Keys live in `SETTING_KEYS`.
 */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const SETTING_KEYS = {
  localUserId: "local_user_id",
  activeLedgerId: "active_ledger_id",
  /** Budget carried into new cycles, in paise; absent = no budget. */
  defaultBudgetPaise: "default_budget_paise",
  /** Theme override: "light" or "dark"; absent = follow the system. */
  themePreference: "theme_preference",
  /** Dev only: ids of the sample expenses, JSON, so they can be removed again. */
  devSampleExpenseIds: "dev_sample_expense_ids",
  /** Dev only: ids of the sample history (cycles, incomes, expenses), JSON. */
  devSampleHistory: "dev_sample_history",
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

export type Setting = typeof settings.$inferSelect;
