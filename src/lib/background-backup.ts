import * as TaskManager from "expo-task-manager";
import { useEffect } from "react";

import { autoBackupIfDue, useDriveBackup } from "@/data";
import { prepareCore } from "@/db/prepare";

import {
  registerBackupTaskAsync,
  unregisterBackupTaskAsync,
} from "../../modules/cowrie-backup-scheduler";
import { reportError } from "./sentry";

/*
 * Daily Drive auto backup while the app is closed. The local `cowrie-backup-scheduler`
 * module runs this task from two triggers, so a phone that holds one back still gets the
 * other:
 * - a job that needs the phone charging and online, at most once per interval below
 *   (Android lifts its battery limits while a phone charges);
 * - a daily alarm at about the time below.
 * The task only calls `autoBackupIfDue`, which backs up only when there's been no backup yet
 * that day and something changed since the last one, so the triggers and the backup on open
 * (`useAutoBackup`) never back up twice in a day. A run that can't back up (signed out, no
 * Drive token without a screen) does nothing and the backup on open covers it.
 */

export const BACKGROUND_BACKUP_TASK = "cowrie-drive-auto-backup";

const SCHEDULE = {
  /**
   * Twice a day, so a phone charged both overnight and during the day gets a chance at
   * each.
   */
  chargingIntervalMinutes: 12 * 60,
  /** 11 pm: the day's entries are in, and most phones are still on and online. */
  alarmHour: 23,
  alarmMinute: 0,
};

// Must be defined at module scope: when the system starts the app for the task, no
// component is mounted. The app entry (`index.ts`) imports this file before Expo Router.
TaskManager.defineTask(BACKGROUND_BACKUP_TASK, async () => {
  try {
    await prepareCore();
    await autoBackupIfDue();
  } catch (error) {
    reportError("Background backup failed", error, "warning");
  }
});

/**
 * Schedules the task (registering again updates the schedule), or cancels it if it's
 * scheduled.
 */
export async function scheduleBackgroundBackup(
  enabled: boolean,
): Promise<void> {
  if (enabled) {
    await registerBackupTaskAsync(BACKGROUND_BACKUP_TASK, SCHEDULE);
  } else if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_BACKUP_TASK)) {
    await unregisterBackupTaskAsync(BACKGROUND_BACKUP_TASK);
  }
}

/**
 * Keeps the task scheduled exactly while a Google account is connected and auto backup is
 * on: at launch, and whenever either changes (connect, sign out, the auto backup switch,
 * deleting the backup, which turns auto backup off). Mounted once, by DatabaseGate.
 */
export function useBackgroundBackupSync(): void {
  const { accountEmail, autoBackup } = useDriveBackup();
  const enabled = accountEmail !== null && autoBackup;
  useEffect(() => {
    scheduleBackgroundBackup(enabled).catch((error: unknown) =>
      reportError("Couldn't schedule the background backup", error, "warning"),
    );
  }, [enabled]);
}
