import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

import type { GoalNotice } from "@/types";

import "./notifications";
import { reportError } from "./sentry";

/*
 * The goals notifications ("Goal reached", "Cycle closed"), on one channel. Permission is
 * asked the first time one is due, not on first launch; without it, nothing is shown. Best
 * effort: a failure never reaches the UI.
 */

const CHANNEL_ID = "goals";

let isChannelReady = false;

async function ensureChannel(): Promise<void> {
  if (isChannelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Goals",
    importance: AndroidImportance.DEFAULT,
  });
  isChannelReady = true;
}

/** Shows the notice, asking for permission first if it hasn't been asked yet. */
export async function notifyGoals(notice: GoalNotice): Promise<void> {
  try {
    // Android 13+ only shows the permission prompt once a channel exists.
    await ensureChannel();
    let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (!granted && canAskAgain) {
      ({ granted } = await Notifications.requestPermissionsAsync());
    }
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: notice.title,
        body: notice.body,
        data: { url: notice.url },
      },
      trigger: { channelId: CHANNEL_ID },
    });
  } catch (error) {
    reportError("Couldn't show the goals notification", error, "warning");
  }
}
