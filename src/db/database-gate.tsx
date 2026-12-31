import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";

import { ANNOUNCEMENTS } from "@/components/announcements/content";
import { idsSeenOnInstall } from "@/components/announcements/due";
import {
  cycleClosedNotice,
  goalReachedNotice,
} from "@/components/goals/labels";
import { Text } from "@/components/ui/text";
import {
  effectiveThemePreference,
  ensureCycles,
  getDarkModeEnabled,
  getDeclinedUpdateVersion,
  getThemePreference,
  markAnnouncementsSeen,
  markInterruptedBackup,
  setDeclinedUpdateVersion,
  takeRestoreNotice,
  useActiveLedger,
  useAutoBackup,
  useCycleCloseKeeper,
  useCycleKeeper,
  useDarkModeEnabled,
  useGoalReachedKeeper,
  useSync,
  useThemePreference,
  useToday,
} from "@/data";
import { toCalendarDate } from "@/domain/dates";
import { notifyGoals } from "@/lib/goal-notifications";
import { reportError } from "@/lib/sentry";
import { useBackgroundBackupSync } from "@/lib/background-backup";
import { useStoreUpdates } from "@/lib/store-updates";
import { useGoalFocusStore } from "@/stores/goal-focus.store";
import { resetTabs } from "@/stores/reset-tabs";
import { showSnackbar } from "@/stores/snackbar.store";
import { useThemeStore } from "@/stores/theme.store";
import type { ClosedCycleGoal, CycleCloseSummary, GoalView } from "@/types";

import { expoDb } from "./client";
import { prepareCore } from "./prepare";

type DatabaseState =
  | { status: "pending" }
  | { status: "ready" }
  | { status: "error"; error: Error };

// The splash screen stays up until there's something to show (see `hideSplash`) and then
// fades out. Both calls belong at module scope: Expo Router hides it on the first frame,
// which is still blank here.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

/** Called once the first screen (or the error) is laid out, so the fade reveals it. */
function hideSplash() {
  SplashScreen.hide();
}

/**
 * Applies pending migrations and the idempotent first-launch seed, hands the database to
 * the data layer (`prepareCore`, shared with the background backup task), and creates the cycles due today, so screens have a current cycle on
 * their first render (on a fresh install there's none until the user picks the first cycle).
 * The saved theme is applied before the app first renders. After a restore (which restarts
 * the app) it says "Backup restored". A fresh install counts the announcements that aren't
 * for new users as seen, so Home only tells a new user what helps them start.
 */
async function prepareDatabase() {
  const { seeded } = await prepareCore();
  if (seeded) markAnnouncementsSeen(idsSeenOnInstall(ANNOUNCEMENTS));
  markInterruptedBackup();
  ensureCycles(toCalendarDate());
  useThemeStore
    .getState()
    .setPreference(
      effectiveThemePreference(getThemePreference(), getDarkModeEnabled()),
    );
  if (takeRestoreNotice()) {
    showSnackbar({ message: "Backup restored", tone: "success" });
  }
}

/**
 * Keeps the theme store on the saved theme (Settings → Appearance writes it), or on light
 * while the `dark_mode` flag is off.
 */
function useThemeSync() {
  const preference = useThemePreference();
  const darkModeEnabled = useDarkModeEnabled();
  const setPreference = useThemeStore((s) => s.setPreference);
  useEffect(
    () => setPreference(effectiveThemePreference(preference, darkModeEnabled)),
    [preference, darkModeEnabled, setPreference],
  );
}

/**
 * Goals that just reached their target get one notification between them. The goal whose
 * screen is open is left out: that screen celebrates instead.
 */
function notifyReached(views: GoalView[]) {
  const onScreen = useGoalFocusStore.getState().goalId;
  const goals = views
    .filter((view) => view.goal.id !== onScreen)
    .map(({ goal }) => goal);
  if (goals.length > 0) void notifyGoals(goalReachedNotice(goals));
}

/** A cycle that just closed: what it saved toward goals. */
function notifyClosed(summary: CycleCloseSummary<ClosedCycleGoal>) {
  void notifyGoals(cycleClosedNotice(summary));
}

/** The update version the user turned down in Play's update sheet (see `useStoreUpdates`). */
const declinedUpdate = {
  get: getDeclinedUpdateVersion,
  set: setDeclinedUpdateVersion,
};

/**
 * The active ledger can change without the user picking another: its owner deletes it, or
 * removes them from it. What the tabs were narrowed to goes with it.
 */
function useTabsFollowLedger() {
  const { id } = useActiveLedger();
  const shown = useRef(id);
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    resetTabs();
  }, [id]);
}

/**
 * Rendered once the database is ready: keeps cycle rows current as days pass, runs the
 * daily Drive auto backup check (and keeps its background task scheduled), tells about goals that reach their target and about what a
 * cycle that closed saved toward goals, keeps shared ledgers in sync, keeps the theme on the saved choice, and offers
 * Play's update sheet when a newer version is out.
 */
function Ready({ children }: { children: ReactNode }) {
  const today = useToday();
  useStoreUpdates(today, declinedUpdate);
  useCycleKeeper();
  useSync();
  useTabsFollowLedger();
  useAutoBackup();
  useBackgroundBackupSync();
  useGoalReachedKeeper(notifyReached);
  useCycleCloseKeeper(notifyClosed);
  useThemeSync();
  return children;
}

function useDatabase(): DatabaseState {
  const [state, setState] = useState<DatabaseState>({ status: "pending" });

  useEffect(() => {
    prepareDatabase().then(
      () => setState({ status: "ready" }),
      (error: unknown) => {
        reportError("Couldn't open the database", error);
        setState({
          status: "error",
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
  }, []);

  return state;
}

/**
 * Prepares the database (migrations, seed, due cycles) before rendering the app. In dev it also
 * exposes the DB to Drizzle Studio (Expo CLI: shift+m → expo-drizzle-studio-plugin);
 * the hook is a no-op in production builds.
 */
export function DatabaseGate({ children }: { children: ReactNode }) {
  useDrizzleStudio(expoDb);
  const state = useDatabase();

  if (state.status === "error") {
    return (
      <View
        onLayout={hideSplash}
        className="flex-1 items-center justify-center gap-2 bg-background px-6"
      >
        <Text variant="h4">Couldn’t open your data</Text>
        <Text variant="muted">{state.error.message}</Text>
      </View>
    );
  }

  if (state.status === "pending") {
    return <View className="flex-1 bg-background" />;
  }

  return (
    <View className="flex-1" onLayout={hideSplash}>
      <Ready>{children}</Ready>
    </View>
  );
}
