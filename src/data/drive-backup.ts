import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { DRIVE_SETTING_KEYS, SETTING_KEYS } from "@/db/models/settings.models";
import * as settingMutations from "@/db/mutations/settings.mutations";
import { hasEntries } from "@/db/queries/backup.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { compareDates, toCalendarDate } from "@/domain/dates";
import { reportError } from "@/lib/sentry";
import type {
  BackupRunResult,
  DriveBackupState,
  DriveBackupStatus,
  DriveFile,
  Executor,
  GoogleAccount,
  PreparedRestore,
  SettingKey,
} from "@/types";

import {
  deleteServerAccount,
  signInToServer,
  signOutOfServer,
  trySignInToServer,
} from "./account";
import { exportBackup, prepareRestore } from "./backup";
import {
  getBackupCloud,
  getBackupFiles,
  getBackupNotifier,
  getDatabase,
  writeDriveState,
} from "./database";
import { BackupError } from "./errors";
import { useLiveQuery } from "./live-query";
import { withSyncPaused } from "./sync";

/*
 * Backup to Google Drive. One backup file per Google account, in the app's hidden Drive
 * folder (appDataFolder): a copy of the database (`exportBackup`), uploaded over the same
 * file each time. Restoring downloads it and goes through the file restore (checked,
 * migrated, this phone's data merged in, swapped in, restart).
 *
 * Like WhatsApp, a phone never silently replaces a backup it didn't make: until it has
 * backed up, restored or skipped (`fileId`), a backup found on Drive must be restored or
 * skipped first. Daily auto backup runs when the app opens or comes back, and from a
 * background task while it's closed (`@/lib/background-backup`), once a day and only when
 * something changed since the last backup.
 *
 * The state lives in settings this phone keeps (`DRIVE_SETTING_KEYS`); it's never in a
 * backup file. Drive and sign-in are `BackupCloud`, set by DatabaseGate.
 */

const NOT_CONNECTED = "Sign in with Google first.";
const OFFLINE = "You’re offline. Connect to the internet and try again.";
const BACKUP_FAILED = "Couldn’t back up right now. Try again later.";
const INTERRUPTED = "Cowrie closed before the backup finished.";

type DriveKey = (typeof DRIVE_SETTING_KEYS)[number];

const STATUSES: readonly DriveBackupStatus[] = ["running", "success", "failed"];

export function readDriveBackupState(db: Executor): DriveBackupState {
  const get = (key: SettingKey) => getSetting(db, key) ?? null;
  const at = get(SETTING_KEYS.driveBackupAt);
  const size = Number(get(SETTING_KEYS.driveBackupSize) ?? NaN);
  const status = get(SETTING_KEYS.driveBackupStatus) as DriveBackupStatus;
  return {
    accountEmail: get(SETTING_KEYS.googleAccountEmail),
    fileId: get(SETTING_KEYS.driveFileId),
    lastBackupAt: at ? new Date(at) : null,
    size: Number.isFinite(size) ? size : null,
    status: STATUSES.includes(status) ? status : "idle",
    error: get(SETTING_KEYS.driveBackupError),
    autoBackup: get(SETTING_KEYS.autoBackupOff) !== "1",
  };
}

export function getDriveBackupState(): DriveBackupState {
  return readDriveBackupState(getDatabase());
}

/** The Drive backup state, live. */
export function useDriveBackup(): DriveBackupState {
  return useLiveQuery(["settings"], readDriveBackupState, []);
}

/** Sets Drive settings; null removes one. */
function saveIn(
  tx: Executor,
  values: Partial<Record<DriveKey, string | null>>,
): void {
  for (const [key, value] of Object.entries(values) as [
    DriveKey,
    string | null,
  ][]) {
    if (value === null) settingMutations.deleteSetting(tx, key);
    else settingMutations.setSetting(tx, key, value);
  }
}

function save(values: Partial<Record<DriveKey, string | null>>): void {
  writeDriveState((tx) => saveIn(tx, values));
}

/** What's known about the backup file: cleared when it's deleted or the account changes. */
const NO_FILE = {
  [SETTING_KEYS.driveFileId]: null,
  [SETTING_KEYS.driveBackupAt]: null,
  [SETTING_KEYS.driveBackupSize]: null,
  [SETTING_KEYS.driveBackupStatus]: null,
  [SETTING_KEYS.driveBackupError]: null,
} as const;

const uploadedValues = (file: DriveFile) => ({
  [SETTING_KEYS.driveFileId]: file.id,
  [SETTING_KEYS.driveBackupAt]: file.modifiedTime.toISOString(),
  [SETTING_KEYS.driveBackupSize]: String(file.size),
  [SETTING_KEYS.driveBackupStatus]: "success",
  [SETTING_KEYS.driveBackupError]: null,
});

/**
 * What to tell the user about a failure: a BackupError's own message, else "offline" or
 * `fallback`. Raw errors (HTTP bodies, SDK codes) are logged, never shown, and reported
 * unless the phone is just offline.
 */
async function toMessage(error: unknown, fallback: string): Promise<string> {
  if (error instanceof BackupError) return error.message;
  const online = await getBackupCloud()
    .isOnline()
    .catch(() => false);
  if (!online) {
    console.warn("Drive backup (offline):", error);
    return OFFLINE;
  }
  reportError("Drive backup", error);
  return fallback;
}

/** Rethrows any failure as a BackupError the screen can show as is. */
async function asBackupError<T>(
  work: () => Promise<T>,
  fallback: string,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new BackupError(await toMessage(error, fallback));
  }
}

async function requireAccount(): Promise<GoogleAccount> {
  const account = await getBackupCloud().getAccount();
  if (!account) throw new BackupError(NOT_CONNECTED);
  return account;
}

/** Records the connected account. A different account than before starts afresh. */
function recordAccount(email: string): void {
  writeDriveState((tx) => {
    const previous = getSetting(tx, SETTING_KEYS.googleAccountEmail);
    if (previous !== email) {
      saveIn(tx, {
        ...NO_FILE,
        [SETTING_KEYS.autoBackupOff]: null,
        [SETTING_KEYS.accountUserId]: null,
      });
    }
    saveIn(tx, { [SETTING_KEYS.googleAccountEmail]: email });
  });
}

// ── Account ────────────────────────────────────────────────────────────────────────────────

/** The connected Google account (name and photo for Settings), or null. */
export async function getGoogleAccount(): Promise<GoogleAccount | null> {
  const account = await getBackupCloud().getAccount();
  if (account) recordAccount(account.email);
  return account;
}

/**
 * Opens Google's account picker, asking for Drive access. Returns the account, or null if
 * the user backed out. Also signs in to the server for shared ledgers (a failure there is
 * only reported), and asks to show backup notifications.
 */
export async function connectGoogleAccount(): Promise<GoogleAccount | null> {
  const account = await asBackupError(
    () => getBackupCloud().signIn(),
    "Couldn’t sign in with Google. Try again.",
  );
  if (!account) return null;
  recordAccount(account.email);
  await trySignInToServer(account);
  await getBackupNotifier().setup();
  return account;
}

/**
 * Signs out and revokes Drive access. The backup on Drive stays; this phone forgets it, so
 * connecting again offers to restore it.
 */
export async function disconnectGoogleAccount(): Promise<void> {
  await waitForBackup();
  await signOutOfServer();
  await getBackupCloud().signOut();
  save(Object.fromEntries(DRIVE_SETTING_KEYS.map((key) => [key, null])));
}

/**
 * Settings › Account › Delete account, after the user confirmed: signs in with Google again
 * to confirm it's them, deletes the account on the server (their shared ledgers with it) and
 * the backup on Drive, then signs out. The data on this phone stays. Returns false if the user backed out of the sign-in (nothing changed). Picking a
 * different account deletes nothing; that account is then the signed-in one. Throws a
 * BackupError.
 */
export async function deleteGoogleAccount(): Promise<boolean> {
  await waitForBackup();
  const current = await asBackupError(
    requireAccount,
    "Couldn’t delete your account right now. Try again later.",
  );
  const confirmed = await asBackupError(
    () => getBackupCloud().signIn(),
    "Couldn’t confirm your Google account. Try again.",
  );
  if (!confirmed) return false;
  if (confirmed.email !== current.email) {
    recordAccount(confirmed.email);
    await trySignInToServer(confirmed);
    throw new BackupError(
      `Nothing was deleted: you chose ${confirmed.email}, which is now signed in.`,
    );
  }
  await asBackupError(async () => {
    // The server first: if it can't be reached, nothing has been deleted yet.
    await withSyncPaused(async () => {
      if (await signInToServer(confirmed)) await deleteServerAccount();
    });
    const cloud = getBackupCloud();
    const fileId =
      getDriveBackupState().fileId ?? (await cloud.findBackup())?.id;
    if (fileId) await cloud.deleteBackup(fileId);
  }, "Couldn’t delete your account right now. Try again later.");
  await disconnectGoogleAccount();
  return true;
}

/**
 * The signed-in Google account (name and photo for Settings), live: undefined while the
 * saved sign-in is restored, null when signed out. Follows sign-in and sign-out.
 */
export function useGoogleAccount(): GoogleAccount | null | undefined {
  const { accountEmail } = useDriveBackup();
  const [account, setAccount] = useState<GoogleAccount | null | undefined>();
  useEffect(() => {
    let cancelled = false;
    getGoogleAccount().then(
      (found) => !cancelled && setAccount(found),
      () => !cancelled && setAccount(null),
    );
    return () => {
      cancelled = true;
    };
  }, [accountEmail]);
  return account;
}

// ── Backup ─────────────────────────────────────────────────────────────────────────────────

/** Uploads to the known file, else the one already on Drive, else a new one. */
async function upload(knownId: string | null, uri: string): Promise<DriveFile> {
  const cloud = getBackupCloud();
  const resolveId = async () =>
    (await cloud.findBackup())?.id ?? (await cloud.createBackup());
  const uploaded = await cloud.upload(knownId ?? (await resolveId()), uri);
  if (uploaded) return uploaded;
  // The file was deleted from Drive since the last backup.
  const retried = knownId ? await cloud.upload(await resolveId(), uri) : null;
  if (!retried) throw new Error("The Drive backup file disappeared");
  return retried;
}

let inFlight: Promise<BackupRunResult> | null = null;

/**
 * Copies the database and uploads it to Drive. One backup at a time: a second call joins
 * the running one. Never throws; a failure is recorded and returned with a message.
 */
export function runBackup(
  now: () => Date = () => new Date(),
): Promise<BackupRunResult> {
  inFlight ??= (async (): Promise<BackupRunResult> => {
    const notifier = getBackupNotifier();
    let started = false;
    let uri: string | null = null;
    try {
      await requireAccount();
      save({
        [SETTING_KEYS.driveBackupStatus]: "running",
        [SETTING_KEYS.driveBackupError]: null,
      });
      started = true;
      await notifier.started();

      // Set before the copy: a change made while it uploads removes it again.
      save({ [SETTING_KEYS.driveBackupUnchanged]: "1" });
      const at = now();
      uri = exportBackup(toCalendarDate(at), at);
      const uploaded = await upload(getDriveBackupState().fileId, uri);
      save(uploadedValues(uploaded));
      await notifier.succeeded(uploaded.modifiedTime);
      return { ok: true };
    } catch (error) {
      const message = await toMessage(error, BACKUP_FAILED);
      if (started) {
        try {
          save({
            [SETTING_KEYS.driveBackupStatus]: "failed",
            [SETTING_KEYS.driveBackupError]: message,
            [SETTING_KEYS.driveBackupUnchanged]: null,
          });
        } catch {}
        await notifier.failed();
      }
      return { ok: false, message };
    } finally {
      if (uri) {
        try {
          getBackupFiles().discard(uri);
        } catch {}
      }
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Settles once no backup is running. */
export function waitForBackup(): Promise<unknown> {
  return inFlight ?? Promise.resolve();
}

/**
 * True when Drive has a backup this phone hasn't backed up to, restored or skipped (one from
 * an old phone). Backing up would replace it, so it must be restored or skipped first.
 */
export async function hasUnadoptedDriveBackup(): Promise<boolean> {
  if (getDriveBackupState().fileId) return false;
  return (await getBackupCloud().findBackup()) !== null;
}

/**
 * Daily auto backup: with an account connected and auto backup on, backs up if there's been
 * no backup yet today (phone time) and the data changed since the last one, or if there's never been one and
 * there's data. Never replaces a backup this phone hasn't restored or skipped.
 */
export async function autoBackupIfDue(now: Date = new Date()): Promise<void> {
  if (!getBackupCloud().isSignedIn()) return;
  if (!isAutoBackupDue(now)) return;
  if (await hasUnadoptedDriveBackup()) return;
  await runBackup(() => now);
}

/**
 * Auto backup is on, none is running, and the last backup was on an earlier day (phone
 * time) with a change since (or there's never been one and there's data). Says nothing
 * about whose backup is on Drive.
 */
function isAutoBackupDue(now: Date): boolean {
  const state = getDriveBackupState();
  if (!state.autoBackup || state.status === "running") return false;
  if (state.lastBackupAt) {
    const unchanged =
      getSetting(getDatabase(), SETTING_KEYS.driveBackupUnchanged) === "1";
    return (
      !unchanged &&
      compareDates(toCalendarDate(state.lastBackupAt), toCalendarDate(now)) < 0
    );
  }
  return hasEntries(getDatabase());
}

/**
 * Right after connecting an account. If Drive has a backup this phone hasn't backed up to,
 * restored or skipped (an old phone's), returns it: it must be restored or skipped before
 * this phone backs up. Otherwise starts the auto backup if it's due (the first backup when
 * there's data, without asking) and returns null without waiting for it. Throws a
 * BackupError if Drive can't be reached.
 */
export async function checkDriveAfterConnect(
  now: Date = new Date(),
): Promise<{ account: GoogleAccount; file: DriveFile } | null> {
  const { account, file } = await findDriveBackup();
  if (file && !getDriveBackupState().fileId) return { account, file };
  if (isAutoBackupDue(now)) void runBackup(() => now);
  return null;
}

/** Turns daily auto backup on or off. */
export function setAutoBackup(enabled: boolean): void {
  save({ [SETTING_KEYS.autoBackupOff]: enabled ? null : "1" });
}

/**
 * Run once at launch: a backup the app was closed during would otherwise show as running
 * forever. A backup still running in this JS runtime (the background task started it just
 * before the app opened) isn't interrupted and is left alone.
 */
export function markInterruptedBackup(): void {
  if (inFlight) return;
  if (getDriveBackupState().status !== "running") return;
  save({
    [SETTING_KEYS.driveBackupStatus]: "failed",
    [SETTING_KEYS.driveBackupError]: INTERRUPTED,
  });
}

/** Let the first screen settle before the auto backup check starts work. */
const AUTO_BACKUP_DELAY_MS = 1500;

/**
 * Runs the auto backup check when the app opens and whenever it comes back to the
 * foreground. Mounted once, by DatabaseGate.
 */
export function useAutoBackup(): void {
  useEffect(() => {
    const check = () =>
      void autoBackupIfDue().catch((error: unknown) =>
        reportError("Auto backup check failed", error, "warning"),
      );
    const timer = setTimeout(check, AUTO_BACKUP_DELAY_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
}

// ── Restore ────────────────────────────────────────────────────────────────────────────────

/**
 * The backup on the connected account's Drive, if any. Throws a BackupError (offline, not
 * connected, Drive unreachable).
 */
export async function findDriveBackup(): Promise<{
  account: GoogleAccount;
  file: DriveFile | null;
}> {
  return asBackupError(async () => {
    const account = await requireAccount();
    recordAccount(account.email);
    return { account, file: await getBackupCloud().findBackup() };
  }, "Couldn’t reach Google Drive. Try again later.");
}

/**
 * Skipping a restore: this phone takes over the Drive file, so its next backup replaces it.
 */
export function skipDriveBackup(file: DriveFile): void {
  save({ [SETTING_KEYS.driveFileId]: file.id });
}

/**
 * Downloads the Drive backup and prepares it like a file restore (checked, migrated, this
 * phone's data merged in). The restored data then backs up to that same file. Next:
 * `applyRestore` and a restart. Throws a BackupError.
 */
export async function prepareDriveRestore(
  file: DriveFile,
): Promise<PreparedRestore> {
  await waitForBackup();
  return asBackupError(async () => {
    const account = await requireAccount();
    const uri = await getBackupCloud().download(file.id);
    return prepareRestore(uri, (tx) =>
      saveIn(tx, {
        [SETTING_KEYS.googleAccountEmail]: account.email,
        ...uploadedValues(file),
      }),
    );
  }, "Couldn’t restore this backup. Try again later.");
}

/**
 * Deletes the backup from Drive and turns auto backup off (else the next launch would make
 * a new one). The data on this phone stays. Throws a BackupError.
 */
export async function deleteDriveBackup(): Promise<void> {
  await waitForBackup();
  await asBackupError(async () => {
    await requireAccount();
    const cloud = getBackupCloud();
    const fileId =
      getDriveBackupState().fileId ?? (await cloud.findBackup())?.id;
    if (fileId) await cloud.deleteBackup(fileId);
    save({ ...NO_FILE, [SETTING_KEYS.autoBackupOff]: "1" });
  }, "Couldn’t delete the backup right now. Try again later.");
}
