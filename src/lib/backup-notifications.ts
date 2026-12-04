import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

import { formatClockTime } from "@/domain/dates";
import type { BackupNotifier } from "@/types";

import "./notifications";
import { reportError } from "./sentry";

/*
 * System notifications for Drive backups (ported from PassCrate): "Backing up…" while it
 * runs, then done or failed. Best effort: a denied permission never fails a backup.
 */

const CHANNEL_ID = "backup";
const PROGRESS_ID = "drive-backup-progress";

let isChannelReady = false;

async function ensureChannel(): Promise<void> {
  if (isChannelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Backups",
    importance: AndroidImportance.DEFAULT,
    sound: null,
    vibrationPattern: null,
    enableVibrate: false,
  });
  isChannelReady = true;
}

/** Android 13+ only shows the permission prompt once a channel exists. */
async function setup(): Promise<void> {
  try {
    await ensureChannel();
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (!granted && canAskAgain) await Notifications.requestPermissionsAsync();
  } catch (error) {
    reportError("Notification setup failed", error, "warning");
  }
}

async function present(
  content: Notifications.NotificationContentInput,
  identifier?: string,
): Promise<void> {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier,
      content,
      trigger: { channelId: CHANNEL_ID },
    });
  } catch (error) {
    reportError("Couldn't show a notification", error, "warning");
  }
}

const dismissProgress = () =>
  Notifications.dismissNotificationAsync(PROGRESS_ID).catch(() => null);

export const backupNotifier: BackupNotifier = {
  setup,
  started: () =>
    present(
      {
        title: "Backing up",
        body: "Uploading your data to Google Drive…",
        sticky: true,
        autoDismiss: false,
      },
      PROGRESS_ID,
    ),
  succeeded: async (at) => {
    await dismissProgress();
    await present({
      title: "Backup complete",
      body: `Your data was backed up to Google Drive at ${formatClockTime(at)}.`,
    });
  },
  failed: async () => {
    await dismissProgress();
    await present({
      title: "Backup failed",
      body: "Couldn’t back up your data. Open Cowrie to try again.",
    });
  },
};
