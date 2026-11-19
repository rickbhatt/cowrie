import { SETTING_KEYS } from "@/db/models/settings.models";
import { getSetting } from "@/db/queries/settings.queries";
import type { Executor } from "@/db/types";

export type Session = { userId: string; ledgerId: string };

/**
 * The local user and the active ledger, from settings (the seed writes both). Every entry
 * is written by this user into this ledger; Phase 2's ledger switcher changes the setting.
 */
export function getSession(db: Executor): Session {
  const userId = getSetting(db, SETTING_KEYS.localUserId);
  const ledgerId = getSetting(db, SETTING_KEYS.activeLedgerId);
  if (!userId || !ledgerId) {
    throw new Error("No local user or active ledger; the seed hasn't run");
  }
  return { userId, ledgerId };
}
