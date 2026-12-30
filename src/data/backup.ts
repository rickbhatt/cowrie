import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import migrations from "@/db/migrations/migrations";
import { DRIVE_SETTING_KEYS, SETTING_KEYS } from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/backup.mutations";
import * as settingMutations from "@/db/mutations/settings.mutations";
import * as queries from "@/db/queries/backup.queries";
import { getLedger, getPersonalLedger } from "@/db/queries/ledgers.queries";
import { getSetting } from "@/db/queries/settings.queries";
import type {
  BackupPreview,
  CalendarDate,
  Db,
  Executor,
  PreparedRestore,
} from "@/types";

import { getBackupFiles, getDatabase, write } from "./database";
import { mergeLiveData } from "./backup-merge";
import { BackupError } from "./errors";
import { getSession } from "./session";

/*
 * Backup and restore by database file. A backup is a consistent copy of the live SQLite
 * database (soft-deleted rows, timestamps and drizzle's migration table included). Restore
 * checks and migrates the picked file on its own, merges this phone's data into it
 * (`backup-merge.ts`), then swaps it in for the live database and the app restarts. Ids
 * are kept. The file work itself is in
 * `BackupFiles`; moving the file to and from Google Drive is in `drive-backup.ts`.
 */

/** Names backup files. Already the app's future name (Cowrie), so it never changes. */
export const BACKUP_FILE_PREFIX = "cowrie-backup";

const NOT_A_BACKUP = "This isn’t a backup file.";
const DAMAGED = "This backup file is damaged and can’t be restored.";
const TOO_NEW =
  "This backup is from a newer version of the app. Update the app, then restore it.";

/** "cowrie-backup-2026-11-26.db". */
export function backupFileName(today: CalendarDate): string {
  return `${BACKUP_FILE_PREFIX}-${today}.db`;
}

/**
 * Writes a backup of the whole database to a new file, stamped with when it was made, and
 * returns its uri (uploaded to Google Drive).
 */
export function exportBackup(
  today: CalendarDate,
  now: Date = new Date(),
): string {
  const files = getBackupFiles();
  const uri = files.snapshot(backupFileName(today));
  const backup = files.open(uri);
  try {
    backup.db.transaction((tx) => {
      // This phone's Drive state isn't part of the data.
      for (const key of DRIVE_SETTING_KEYS) {
        settingMutations.deleteSetting(tx, key);
      }
      settingMutations.setSetting(
        tx,
        SETTING_KEYS.backupExportedAt,
        now.toISOString(),
      );
    });
  } finally {
    backup.close();
  }
  return uri;
}

const newestMigrationAt = () => migrations.journal.entries.at(-1)?.when ?? 0;

/**
 * Checks a backup database and brings it up to this app's schema, in place: it must be an
 * intact database of this app, from this version or older, with its user and ledger and no
 * broken links.
 */
async function checkAndMigrate(db: Db): Promise<void> {
  let tables: string[];
  try {
    tables = queries.listTables(db);
  } catch {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (!tables.includes("__drizzle_migrations") || !tables.includes("ledgers")) {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (!queries.isIntact(db)) throw new BackupError(DAMAGED);
  if ((queries.lastMigrationAt(db) ?? 0) > newestMigrationAt()) {
    throw new BackupError(TOO_NEW);
  }
  try {
    await migrate(db, migrations);
  } catch {
    throw new BackupError(DAMAGED);
  }
  if (queries.countForeignKeyProblems(db) > 0) throw new BackupError(DAMAGED);

  let session;
  try {
    session = getSession(db);
  } catch {
    throw new BackupError(DAMAGED);
  }
  if (
    !getLedger(db, session.ledgerId) ||
    !queries.userExists(db, session.userId) ||
    !getPersonalLedger(db, session.userId)
  ) {
    throw new BackupError(DAMAGED);
  }
}

/**
 * Adds this phone's data to the checked backup, then leaves it as one file that says
 * "Backup restored" on the next launch. Returns when the backup was made.
 */
function mergeAndFinish(
  db: Db,
  finish?: (tx: Executor) => void,
): BackupPreview {
  mergeLiveData(db, getDatabase());
  if (queries.countForeignKeyProblems(db) > 0) {
    throw new Error("Merging this phone's data broke a link between rows");
  }
  const exportedAt = getSetting(db, SETTING_KEYS.backupExportedAt);
  db.transaction((tx) => {
    settingMutations.deleteSetting(tx, SETTING_KEYS.backupExportedAt);
    settingMutations.setSetting(tx, SETTING_KEYS.backupRestored, "1");
    finish?.(tx);
  });
  mutations.setSingleFileJournal(db);
  return { exportedAt: exportedAt ? new Date(exportedAt) : null };
}

/**
 * Takes a backup file (a downloaded copy in the cache, which it moves), checks and migrates
 * it, and merges this phone's data into it, ready for `applyRestore`. `finish` writes last
 * changes into the restored copy (the Drive state of the backup it came from). The live
 * database is only read. Throws a BackupError, with a message for the user, if the file
 * can't be restored.
 */
export async function prepareRestore(
  fileUri: string,
  finish?: (tx: Executor) => void,
): Promise<PreparedRestore> {
  const files = getBackupFiles();
  const uri = files.stage(fileUri);
  try {
    const backup = files.open(uri);
    try {
      await checkAndMigrate(backup.db);
      return { uri, preview: mergeAndFinish(backup.db, finish) };
    } finally {
      backup.close();
    }
  } catch (error) {
    files.discard(uri);
    throw error;
  }
}

/** Drops a prepared restore the user cancelled. */
export function cancelRestore(prepared: PreparedRestore): void {
  getBackupFiles().discard(prepared.uri);
}

/**
 * Closes the live database and swaps the prepared backup in for it. The app must restart
 * right after, whether this returns or throws (a failed swap puts the old file back).
 */
export function applyRestore(prepared: PreparedRestore): void {
  getBackupFiles().replaceLive(prepared.uri);
}

/**
 * True once after launching on a restored backup (for "Backup restored"); clears the mark.
 */
export function takeRestoreNotice(): boolean {
  const db = getDatabase();
  if (getSetting(db, SETTING_KEYS.backupRestored) === undefined) return false;
  write(["settings"], (tx) =>
    settingMutations.deleteSetting(tx, SETTING_KEYS.backupRestored),
  );
  return true;
}
