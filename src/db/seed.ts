import { eq } from "drizzle-orm";

import type {
  CategoryColor,
  CategoryIcon,
  Db,
  Executor,
  SeedResult,
} from "@/types";

import { newId } from "./id";
import * as schema from "./schema";

/** The categories every new ledger starts with, in the add sheet's initial order (design: Manage categories). */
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
  { name: "Shopping", icon: "cart", color: "pink" },
  { name: "Health", icon: "medkit", color: "cyan" },
  { name: "Entertainment", icon: "play", color: "purple" },
  { name: "Subscriptions", icon: "repeat", color: "indigo" },
  { name: "Miscellaneous", icon: "misc", color: "indigo" },
];

export const DEFAULT_USER_NAME = "Me";
export const DEFAULT_LEDGER_NAME = "Personal";

/** Gives a new ledger the default categories. */
export function insertDefaultCategories(
  db: Pick<Executor, "insert">,
  ledgerId: string,
  now: Date = new Date(),
): void {
  db.insert(schema.categories)
    .values(
      DEFAULT_CATEGORIES.map((category, index) => ({
        id: newId(),
        ledgerId,
        ...category,
        sortOrder: index,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .run();
}

function readSetting(db: Pick<Db, "select">, key: string) {
  return db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, key))
    .get()?.value;
}

/**
 * Writes feature flags that aren't set yet (dark mode off). Idempotent, and runs on every
 * launch so existing installs get new flags too; a value already saved is kept.
 */
export function seedFlags(db: Db): void {
  db.insert(schema.settings)
    .values({ key: schema.SETTING_KEYS.darkMode, value: "false" })
    .onConflictDoNothing()
    .run();
}

/**
 * Creates the local user, the "Personal" ledger (owned by that user, `is_personal`) and the default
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
        isPersonal: true,
        usesCycles: true,
        tracksIncome: true,
        tracksBudget: true,
        icon: "user",
        color: "indigo",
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
    insertDefaultCategories(tx, newLedgerId, now);
    tx.insert(schema.settings)
      .values([
        { key: schema.SETTING_KEYS.localUserId, value: newUserId },
        { key: schema.SETTING_KEYS.activeLedgerId, value: newLedgerId },
      ])
      .run();

    return { userId: newUserId, ledgerId: newLedgerId, seeded: true };
  });
}
