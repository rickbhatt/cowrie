/*
 * Which help belongs to which screen. A route is its `useSegments()` joined with "/".
 * Every screen under `src/app/` is in one of the two lists (routes.test.ts checks).
 */
import type { HelpScreenId } from "@/types";

export const HELP_ROUTES: Readonly<Record<string, HelpScreenId>> = {
  "(tabs)": "home",
  "(tabs)/expenses": "expenses",
  "(tabs)/insights": "insights",
  "(tabs)/manage": "manage",
  "(tabs)/manage/settings": "settings",
  income: "income",
  "category/[id]": "category",
  cycles: "cycles",
  goals: "goals",
  "goals/[id]": "goal",
  ledgers: "ledgers",
  "ledgers/[id]": "ledger",
  join: "join",
  "join/[code]": "join",
  "settings/cycle": "cycleSettings",
  "settings/income-budget": "incomeBudget",
  "settings/categories": "categories",
  "settings/backup": "backup",
  "settings/export": "export",
};

/** Screens with no help: first launch, and short ones that explain themselves. */
export const ROUTES_WITHOUT_HELP: readonly string[] = [
  "welcome",
  "first-cycle",
  "settings/about",
  "settings/feedback",
  "settings/appearance",
  "settings/account",
  "settings/find-backup",
  "settings/restore",
];

/** The help for the screen at `segments`, or null if it has none. */
export function helpScreenFor(
  segments: readonly string[],
): HelpScreenId | null {
  return HELP_ROUTES[segments.join("/")] ?? null;
}
