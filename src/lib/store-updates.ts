import * as InAppUpdates from "expo-in-app-updates";
import type { UpdateInfo } from "expo-in-app-updates";
import { useEffect, useEffectEvent, useRef } from "react";
import { Platform } from "react-native";

import { useLaunchSheetsStore } from "@/stores/launch-sheets.store";
import type { CalendarDate } from "@/types";

/*
 * Google Play in-app updates (Android). When Play has a newer version, Play's own sheet asks
 * the user to update; the app draws nothing. The kind of update comes from the priority given
 * to the release in Play (set through the Play Developer API, 0 by default):
 * - 4 or 5: immediate. A full-screen Play flow that installs before the app can be used.
 * - lower: flexible. It downloads in the background while the app is used, then Play
 *   restarts the app into the new version.
 * Only installs from Play see it (internal testing and internal app sharing included), and
 * only release builds ask: a dev build isn't from Play.
 */
const ENABLED = Platform.OS === "android" && !__DEV__;

/** Whether to show Play's update sheet for `info`, given the version the user turned down. */
export function shouldOfferStoreUpdate(
  info: UpdateInfo,
  declinedVersion: string | null,
): boolean {
  if (!info.updateAvailable) return false;
  // Play requires an interrupted immediate update to be resumed, and a high-priority
  // (immediate) update is asked for even if the user turned it down before.
  if (info.updateInProgress || info.serverUpdateType === "IMMEDIATE") {
    return true;
  }
  return !info.storeVersion || info.storeVersion !== declinedVersion;
}

type DeclinedVersion = {
  get: () => string | null;
  set: (version: string) => void;
};

/**
 * Offers Play's update sheet when a newer version is out: when the app opens, and again on
 * the first foreground of each new day (`today` changing). A flexible update the user turns
 * down isn't offered again until a newer version comes out. Mount once.
 */
export function useStoreUpdates(
  today: CalendarDate,
  declined: DeclinedVersion,
): void {
  // The version on Play's sheet right now, and whether a check is running.
  const offered = useRef<string | null>(null);
  const checking = useRef(false);

  const onCancelled = useEffectEvent(() => {
    const version = offered.current;
    offered.current = null;
    if (version) declined.set(version);
  });

  const check = useEffectEvent(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const info = await InAppUpdates.checkForUpdate();
      if (!shouldOfferStoreUpdate(info, declined.get())) return;
      offered.current = info.storeVersion ?? null;
      useLaunchSheetsStore.getState().markUpdateOffered();
      // No argument: Play's priority picks immediate or flexible.
      if (!(await InAppUpdates.startUpdate())) offered.current = null;
    } catch {
      // Offline, or Play isn't available (not installed from Play): ask another day.
      offered.current = null;
    } finally {
      checking.current = false;
    }
  });

  useEffect(() => {
    if (!ENABLED) return;
    return InAppUpdates.addUpdateListener("updateCancelled", () =>
      onCancelled(),
    );
  }, []);

  useEffect(() => {
    if (ENABLED) void check();
  }, [today]);
}
