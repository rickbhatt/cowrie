import { eq } from "drizzle-orm";
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import type { CategoryIcon } from "@/domain/entries";
import type { CategoryColor } from "@/theme/categories";

import { newId } from "./id";
import * as schema from "./schema";

type Db = ExpoSQLiteDatabase<typeof schema>;

/** First-launch categories, in the add sheet's initial order (design: Manage categories). */
export const DEFAULT_CATEGORIES: readonly {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
}[] = [
  { name: "Food & Dining", icon: "cutlery", color: "orange" },
  { name: "Groceries", icon: "basket", color: "teal" },
  { name: "Transport", icon: "car", color: "blue" },
  { name: "Rent", icon: "home", color: "violet" },
  { name: "Bills & Utilities", icon: "bolt", color: "amber" },
  { name: "Shopping", icon: "bag", color: "pink" },
  { name: "Health", icon: "heart", color: "cyan" },
  { name: "Entertainment", icon: "play", color: "purple" },
  { name: "Subscriptions", icon: "repeat", color: "indigo" },
];

export const DEFAULT_USER_NAME = "Me";
export const DEFAULT_LEDGER_NAME = "Personal";

export type SeedResult = { userId: string; ledgerId: string; seeded: boolean };

function readSetting(db: Pick<Db, "select">, key: string) {
  return db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, key))
    .get()?.value;
}

/**
 * Creates the local user, the "Personal" ledger (owned by that user) and the default
 * categories, all in one transaction. Idempotent: once `local_user_id` and
 * `active_ledger_id` are set it changes nothing and returns them.
 */
export function seedDatabase(db: Db): SeedResult {
  return db.transaction((tx) => {
    const userId = readSetting(tx, schema.SETTING_KEYS.localUserId);
    const ledgerId = readSetting(tx, schema.SETTING_KEYS.activeLedgerId);
    if (userId && ledgerId) return { userId, ledgerId, seeded: false };

    const now = new Date();
    const stamps = { createdAt: now, updatedAt: now };
    const newUserId = newId();
    const newLedgerId = newId();

    tx.insert(schema.users)
      .values({ id: newUserId, name: DEFAULT_USER_NAME, ...stamps })
      .run();
    tx.insert(schema.ledgers)
      .values({
        id: newLedgerId,
        name: DEFAULT_LEDGER_NAME,
        ownerId: newUserId,
        currency: "INR",
        ...stamps,
      })
      .run();
    tx.insert(schema.ledgerMembers)
      .values({
        ledgerId: newLedgerId,
        userId: newUserId,
        role: "owner",
        joinedAt: now,
        ...stamps,
      })
      .run();
    tx.insert(schema.categories)
      .values(
        DEFAULT_CATEGORIES.map((category, index) => ({
          id: newId(),
          ledgerId: newLedgerId,
          ...category,
          sortOrder: index,
          ...stamps,
        })),
      )
      .run();
    tx.insert(schema.settings)
      .values([
        { key: schema.SETTING_KEYS.localUserId, value: newUserId },
        { key: schema.SETTING_KEYS.activeLedgerId, value: newLedgerId },
      ])
      .run();

    return { userId: newUserId, ledgerId: newLedgerId, seeded: true };
  });
}
