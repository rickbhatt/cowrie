import { SETTING_KEYS } from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/settings.mutations";
import * as queries from "@/db/queries/settings.queries";
import type { Executor, Paise, ThemePreference } from "@/types";

import { getDatabase, write } from "./database";
import { assertBudget } from "./errors";
import { useLiveQuery } from "./live-query";

/*
 * Typed settings. The table is device-local key/value text; each setting gets a reader
 * and a writer here, so screens never see the raw strings.
 */

export function readDefaultBudget(db: Executor): Paise | null {
  const raw = queries.getSetting(db, SETTING_KEYS.defaultBudgetPaise);
  const value = raw === undefined ? NaN : Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** The budget new cycles start with (null = no budget). */
export function getDefaultBudget(): Paise | null {
  return readDefaultBudget(getDatabase());
}

/**
 * Sets the budget new cycles start with; null clears it. Cycles that already exist keep
 * theirs (`setCycleBudget` changes one).
 */
export function setDefaultBudget(budgetPaise: Paise | null): void {
  assertBudget(budgetPaise);
  write(["settings"], (tx) => {
    if (budgetPaise === null) {
      mutations.deleteSetting(tx, SETTING_KEYS.defaultBudgetPaise);
    } else {
      mutations.setSetting(
        tx,
        SETTING_KEYS.defaultBudgetPaise,
        String(budgetPaise),
      );
    }
  });
}

export function useDefaultBudget(): Paise | null {
  return useLiveQuery(["settings"], readDefaultBudget, []);
}

export function readThemePreference(db: Executor): ThemePreference {
  const raw = queries.getSetting(db, SETTING_KEYS.themePreference);
  return raw === "light" || raw === "dark" ? raw : "system";
}

/** The theme override (Settings → Appearance). */
export function getThemePreference(): ThemePreference {
  return readThemePreference(getDatabase());
}

/** Sets the theme override; "system" removes it. */
export function setThemePreference(preference: ThemePreference): void {
  if (!["system", "light", "dark"].includes(preference)) {
    throw new RangeError(`Unknown theme preference: ${preference}`);
  }
  write(["settings"], (tx) => {
    if (preference === "system") {
      mutations.deleteSetting(tx, SETTING_KEYS.themePreference);
    } else {
      mutations.setSetting(tx, SETTING_KEYS.themePreference, preference);
    }
  });
}

export function useThemePreference(): ThemePreference {
  return useLiveQuery(["settings"], readThemePreference, []);
}

/** Whether "How goals work" has been dismissed (Goals shows it on the first visit). */
export function readGoalsInfoSeen(db: Executor): boolean {
  return queries.getSetting(db, SETTING_KEYS.goalsInfoSeen) === "1";
}

export function getGoalsInfoSeen(): boolean {
  return readGoalsInfoSeen(getDatabase());
}

/** Remembers that "How goals work" was seen, so Goals doesn't open it again by itself. */
export function markGoalsInfoSeen(): void {
  write(["settings"], (tx) => {
    mutations.setSetting(tx, SETTING_KEYS.goalsInfoSeen, "1");
  });
}

/** The `dark_mode` flag: only "true" turns dark mode on. */
export function readDarkModeEnabled(db: Executor): boolean {
  return queries.getSetting(db, SETTING_KEYS.darkMode) === "true";
}

export function getDarkModeEnabled(): boolean {
  return readDarkModeEnabled(getDatabase());
}

/** Whether dark mode is available (when it isn't, the app is light-only). */
export function useDarkModeEnabled(): boolean {
  return useLiveQuery(["settings"], readDarkModeEnabled, []);
}

/** The theme to apply: the saved preference, or always light while dark mode is off. */
export function effectiveThemePreference(
  preference: ThemePreference,
  darkModeEnabled: boolean,
): ThemePreference {
  return darkModeEnabled ? preference : "light";
}

/** Whether the "Cycle closed" goals notification is on (it is unless turned off). */
export function readCycleCloseNotice(db: Executor): boolean {
  return queries.getSetting(db, SETTING_KEYS.cycleCloseNoticeOff) !== "1";
}

/** Turns the "Cycle closed" goals notification on or off (the switch on Goals). */
export function setCycleCloseNotice(enabled: boolean): void {
  write(["settings"], (tx) => {
    if (enabled) mutations.deleteSetting(tx, SETTING_KEYS.cycleCloseNoticeOff);
    else mutations.setSetting(tx, SETTING_KEYS.cycleCloseNoticeOff, "1");
  });
}

export function useCycleCloseNotice(): boolean {
  return useLiveQuery(["settings"], readCycleCloseNotice, []);
}

/** Whether shaking the phone opens the screen's help (it does unless turned off). */
export function readShakeForHelp(db: Executor): boolean {
  return queries.getSetting(db, SETTING_KEYS.shakeForHelpOff) !== "1";
}

/** Turns Shake for help on or off (the switch in Settings). */
export function setShakeForHelp(enabled: boolean): void {
  write(["settings"], (tx) => {
    if (enabled) mutations.deleteSetting(tx, SETTING_KEYS.shakeForHelpOff);
    else mutations.setSetting(tx, SETTING_KEYS.shakeForHelpOff, "1");
  });
}

export function useShakeForHelp(): boolean {
  return useLiveQuery(["settings"], readShakeForHelp, []);
}

const NO_IDS: readonly string[] = [];

/** The ids of the feature announcements already seen. */
export function readSeenAnnouncements(db: Executor): readonly string[] {
  const raw = queries.getSetting(db, SETTING_KEYS.announcementsSeen);
  if (raw === undefined) return NO_IDS;
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string")
      : NO_IDS;
  } catch {
    return NO_IDS;
  }
}

export function getSeenAnnouncements(): readonly string[] {
  return readSeenAnnouncements(getDatabase());
}

/** Adds `ids` to the announcements seen ("Got it"); ones already there stay once. */
export function markAnnouncementsSeen(ids: readonly string[]): void {
  write(["settings"], (tx) => {
    const seen = new Set([...readSeenAnnouncements(tx), ...ids]);
    mutations.setSetting(
      tx,
      SETTING_KEYS.announcementsSeen,
      JSON.stringify([...seen]),
    );
  });
}

/**
 * Dev only: forgets every announcement seen, so Home shows them all again (as after an
 * update, the ones not for new users included).
 */
export function resetSeenAnnouncements(): void {
  write(["settings"], (tx) => {
    mutations.deleteSetting(tx, SETTING_KEYS.announcementsSeen);
  });
}

export function useSeenAnnouncements(): readonly string[] {
  return useLiveQuery(["settings"], readSeenAnnouncements, []);
}

/** The Play Store version code whose update the user turned down, or null. */
export function getDeclinedUpdateVersion(): string | null {
  return (
    queries.getSetting(getDatabase(), SETTING_KEYS.declinedUpdateVersion) ??
    null
  );
}

/** Remembers that the update to `version` was turned down, so it isn't offered again. */
export function setDeclinedUpdateVersion(version: string): void {
  write(["settings"], (tx) => {
    mutations.setSetting(tx, SETTING_KEYS.declinedUpdateVersion, version);
  });
}

/** The folder the last exported PDF was saved to (Export's Download), or null. */
export function getExportFolder(): string | null {
  return queries.getSetting(getDatabase(), SETTING_KEYS.exportFolderUri) ?? null;
}

/** Remembers the folder a PDF was saved to, so the picker opens there next time. */
export function setExportFolder(uri: string): void {
  write(["settings"], (tx) => {
    mutations.setSetting(tx, SETTING_KEYS.exportFolderUri, uri);
  });
}
