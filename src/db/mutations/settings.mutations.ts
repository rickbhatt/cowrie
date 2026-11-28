import { eq } from "drizzle-orm";

import type { Executor, SettingKey } from "@/types";

import { settings } from "../models/settings.models";

/** Inserts or replaces a setting. */
export function setSetting(db: Executor, key: SettingKey, value: string): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();
}

/** Settings are device-local and not synced, so they're deleted outright. */
export function deleteSetting(db: Executor, key: SettingKey): void {
  db.delete(settings).where(eq(settings.key, key)).run();
}
