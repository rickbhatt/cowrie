import { SETTING_KEYS } from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/settings.mutations";
import * as queries from "@/db/queries/settings.queries";
import type { Executor } from "@/db/types";
import type { Paise } from "@/domain/money";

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

/** "system" follows the OS setting; "light" / "dark" override it for the app. */
export type ThemePreference = "system" | "light" | "dark";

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
