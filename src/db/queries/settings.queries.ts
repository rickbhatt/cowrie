import { eq } from "drizzle-orm";

import { settings, type SettingKey } from "../models/settings.models";
import type { Executor } from "../types";

/** A setting's raw value, or undefined when it isn't set. */
export function getSetting(db: Executor, key: SettingKey): string | undefined {
  return db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, key))
    .get()?.value;
}
