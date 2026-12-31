import { SETTING_KEYS } from "@/db/models/settings.models";
import { deleteSetting } from "@/db/mutations/settings.mutations";
import type {
  AccountServer,
  BackupCloud,
  BackupFiles,
  BackupNotifier,
  DataTable,
  Db,
  SyncServer,
} from "@/types";

import { notifyChanged } from "./changes";

/*
 * The data layer doesn't open the database itself: DatabaseGate hands it the app's client
 * once migrations and the seed have run, and tests hand it an in-memory one. That keeps
 * expo-sqlite out of this module, so the repositories and hooks run under Jest.
 */

let current: Db | null = null;

export function setDatabase(db: Db | null): void {
  current = db;
}

export function getDatabase(): Db {
  if (!current) throw new Error("The database isn't open yet");
  return current;
}

let backupFiles: BackupFiles | null = null;

/**
 * The file work behind backup and restore (expo-sqlite and expo-file-system in the app,
 * node in tests). DatabaseGate sets it with the database.
 */
export function setBackupFiles(files: BackupFiles | null): void {
  backupFiles = files;
}

export function getBackupFiles(): BackupFiles {
  if (!backupFiles) throw new Error("Backup files aren't set up yet");
  return backupFiles;
}

let backupCloud: BackupCloud | null = null;
let backupNotifier: BackupNotifier | null = null;

/**
 * Google Drive and the account (Google sign-in in the app, in memory in tests), and the
 * backup notifications. DatabaseGate sets them with the database.
 */
export function setBackupCloud(
  cloud: BackupCloud | null,
  notifier: BackupNotifier | null = null,
): void {
  backupCloud = cloud;
  backupNotifier = notifier;
}

export function getBackupCloud(): BackupCloud {
  if (!backupCloud) throw new Error("Google Drive isn't set up yet");
  return backupCloud;
}

let accountServer: AccountServer | null = null;

/** The account on the server (Supabase in the app, in memory in tests). */
export function setAccountServer(server: AccountServer | null): void {
  accountServer = server;
}

export function getAccountServer(): AccountServer {
  if (!accountServer) throw new Error("The account server isn't set up yet");
  return accountServer;
}

let syncServer: SyncServer | null = null;

/** Where shared ledgers sync to (Supabase in the app, in memory in tests). */
export function setSyncServer(server: SyncServer | null): void {
  syncServer = server;
}

/** Null when there's none: nothing syncs. */
export function getSyncServer(): SyncServer | null {
  return syncServer;
}

const SILENT: BackupNotifier = {
  setup: async () => {},
  started: async () => {},
  succeeded: async () => {},
  failed: async () => {},
};

export function getBackupNotifier(): BackupNotifier {
  return backupNotifier ?? SILENT;
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Runs `work` in one transaction, then tells live hooks reading `tables` to refresh.
 * Listeners hear about the change only after it's committed, and not at all if it fails.
 * Don't nest: helpers called from inside take the transaction instead. The write counts as
 * a change for the daily auto backup to carry.
 */
export function write<T>(tables: readonly DataTable[], work: (tx: Tx) => T): T {
  const result = getDatabase().transaction((tx) => {
    const value = work(tx);
    deleteSetting(tx, SETTING_KEYS.driveBackupUnchanged);
    return value;
  });
  notifyChanged(tables);
  return result;
}

/**
 * `write` for sync, which only knows what it changes as it goes: `work` reports each table it
 * wrote to `changed`. Nothing changed: no hook refreshes and there's nothing new to back up.
 */
export function writeSynced(
  work: (tx: Tx, changed: (table: DataTable) => void) => void,
): void {
  const tables = new Set<DataTable>();
  getDatabase().transaction((tx) => {
    work(tx, (table) => tables.add(table));
    if (tables.size > 0) deleteSetting(tx, SETTING_KEYS.driveBackupUnchanged);
  });
  notifyChanged([...tables]);
}

/**
 * `write` for this phone's Drive backup state (`DRIVE_SETTING_KEYS`). That state isn't data,
 * so writing it doesn't count as a change to back up.
 */
export function writeDriveState<T>(work: (tx: Tx) => T): T {
  const result = getDatabase().transaction((tx) => work(tx));
  notifyChanged(["settings"]);
  return result;
}
