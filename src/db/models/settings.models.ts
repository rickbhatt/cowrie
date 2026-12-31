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
  /**
   * Feature flag: "true" lets the app use dark mode (and shows Settings → Appearance);
   * anything else keeps it light-only. Seeded as "false".
   */
  darkMode: "dark_mode",
  /** Only inside a backup file: when it was exported (ISO). Removed when it's restored. */
  backupExportedAt: "backup_exported_at",
  /** Set in a restored backup; the next launch says "Backup restored" and removes it. */
  backupRestored: "backup_restored",
  /** The Google account backups go to (its email); absent = none connected. */
  googleAccountEmail: "google_account_email",
  /**
   * That account's user id on the server, once this phone's data was adopted by it; absent =
   * no server account. Kept apart from `local_user_id`, which stays after signing out.
   */
  accountUserId: "account_user_id",
  /** The backup file in that account's Drive appDataFolder this phone backs up to. */
  driveFileId: "drive_file_id",
  /** When the Drive file was last written (ISO), and its size in bytes. */
  driveBackupAt: "drive_backup_at",
  driveBackupSize: "drive_backup_size",
  /** "running", "success" or "failed"; absent = no backup tried yet. */
  driveBackupStatus: "drive_backup_status",
  /** Why the latest backup failed, written for the user. */
  driveBackupError: "drive_backup_error",
  /**
   * "1" while nothing has changed since the latest backup started: every data write removes
   * it. Absent = changed, or not known, so auto backup errs towards backing up.
   */
  driveBackupUnchanged: "drive_backup_unchanged",
  /** "1" once the "How goals work" dialog has been dismissed; absent = not seen yet. */
  goalsInfoSeen: "goals_info_seen",
  /**
   * The goal pinned to Home, its id; absent = none pinned. One per user (goals don't belong
   * to a ledger), and a preference of this phone's user, so it isn't a column on `goals`.
   */
  pinnedGoalId: "pinned_goal_id",
  /** "1" when the "Cycle closed" goals notification is off; absent = on. */
  cycleCloseNoticeOff: "cycle_close_notice_off",
  /**
   * Ids of the feature announcements this phone has seen (closed with "Got it"), JSON;
   * absent = none seen.
   */
  announcementsSeen: "announcements_seen",
  /** "1" when Shake for help is off; absent = on. */
  shakeForHelpOff: "shake_for_help_off",
  /** "1" when daily auto backup is off; absent = on. */
  autoBackupOff: "auto_backup_off",
  /**
   * The Play Store version code whose update the user turned down; that version isn't
   * offered again (a newer one is). Absent = none turned down.
   */
  declinedUpdateVersion: "declined_update_version",
  /**
   * The folder (an Android SAF tree URI) the last exported PDF was saved to; the folder
   * picker opens there next time. Absent = none picked yet.
   */
  exportFolderUri: "export_folder_uri",
  /** The last day Play's rating sheet was asked for (YYYY-MM-DD); absent = never. */
  reviewPromptLastAt: "review_prompt_last_at",
  /** How many times Play's rating sheet has been asked for; absent = 0. */
  reviewPromptCount: "review_prompt_count",
  /**
   * The end date of the latest finished Personal cycle the rating prompt has looked at ("" =
   * none had finished). Absent until Home first checks, which records it without asking, so
   * cycles that finished before the prompt existed aren't a moment to ask.
   */
  reviewPromptCycleEnd: "review_prompt_cycle_end",
  /**
   * Ids of the ledgers whose owners removed this user, JSON, until the app has told them.
   * Absent = none.
   */
  removedFromLedgers: "removed_from_ledgers",
  /** Dev only: ids of the sample expenses, JSON, so they can be removed again. */
  devSampleExpenseIds: "dev_sample_expense_ids",
  /** Dev only: ids of the sample history (cycles, incomes, expenses), JSON. */
  devSampleHistory: "dev_sample_history",
} as const;

/**
 * The end date of the last finished cycle the "Cycle closed" notification has handled in a
 * ledger (told about, or passed over), one key per ledger; "" = none had finished. Absent
 * until the app first checks, which records it without telling, so cycles that finished
 * before the notification existed aren't announced.
 */
export const cycleCloseToldKey = (ledgerId: string) =>
  `cycle_close_told:${ledgerId}` as const;

/**
 * The Google Drive backup state and the signed-in account. It describes this phone, not the data: a backup file never
 * carries it (it's taken out of the copy), and a restore keeps this phone's.
 */
export const DRIVE_SETTING_KEYS = [
  SETTING_KEYS.googleAccountEmail,
  SETTING_KEYS.accountUserId,
  SETTING_KEYS.driveFileId,
  SETTING_KEYS.driveBackupAt,
  SETTING_KEYS.driveBackupSize,
  SETTING_KEYS.driveBackupStatus,
  SETTING_KEYS.driveBackupError,
  SETTING_KEYS.driveBackupUnchanged,
  SETTING_KEYS.autoBackupOff,
] as const;
