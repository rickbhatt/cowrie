import { eq, sql } from "drizzle-orm";

import type { Executor } from "@/types";

import { expenses } from "../models/expenses.models";
import { goalEntries, goals } from "../models/goals.models";
import { incomes } from "../models/incomes.models";
import { ledgerMembers, ledgers } from "../models/ledgers.models";
import { users } from "../models/users.models";

/** Keeps `updated_at` as it is: who a row belongs to isn't an edit, and merges go by it. */
const unedited = { updatedAt: sql`updated_at` };

/**
 * Gives the user `from` the id `to`, on every row of theirs, deleted ones included. Their
 * name changes to `name`, if given; when they were created stays.
 */
export function changeUserId(
  db: Executor,
  from: string,
  to: string,
  name: string | null,
): void {
  const user = db.select().from(users).where(eq(users.id, from)).get();
  if (!user) throw new Error(`User ${from} is missing`);
  const row = { ...user, id: to, name: name ?? user.name };
  // Rows point at both ids along the way, so the new user comes first and the old goes last.
  db.insert(users)
    .values(row)
    .onConflictDoUpdate({ target: users.id, set: row })
    .run();
  db.update(ledgers)
    .set({ ownerId: to, ...unedited })
    .where(eq(ledgers.ownerId, from))
    .run();
  db.update(ledgerMembers)
    .set({ userId: to, ...unedited })
    .where(eq(ledgerMembers.userId, from))
    .run();
  for (const table of [expenses, incomes, goals, goalEntries]) {
    db.update(table)
      .set({ createdBy: to, ...unedited })
      .where(eq(table.createdBy, from))
      .run();
  }
  db.delete(users).where(eq(users.id, from)).run();
}
