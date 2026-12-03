import { and, eq, inArray, isNull, min, sql } from "drizzle-orm";

import type { Executor, RawExecutor } from "@/types";

import { categories } from "../models/categories.models";
import { expenses } from "../models/expenses.models";
import { goalEntries, goals } from "../models/goals.models";
import { incomes } from "../models/incomes.models";
import { settings } from "../models/settings.models";
import { users } from "../models/users.models";

/*
 * What restore reads: checks on a backup database file before it replaces the live one,
 * and the rows it merges in from the live database.
 */

/** The file's table names. Throws if the file isn't an SQLite database. */
export function listTables(db: RawExecutor): string[] {
  return db
    .all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'table'`,
    )
    .map((table) => table.name);
}

/** SQLite's own check of the file's pages and indexes: true when it's intact. */
export function isIntact(db: RawExecutor): boolean {
  const rows = db.all<{ quick_check: string }>(sql`PRAGMA quick_check`);
  return rows.length === 1 && rows[0].quick_check === "ok";
}

/** When the newest migration applied to the file was made (journal ms), or null. */
export function lastMigrationAt(db: RawExecutor): number | null {
  const row = db.all<{ at: number | null }>(
    sql`SELECT max(created_at) AS at FROM __drizzle_migrations`,
  )[0];
  return row?.at ?? null;
}

/** How many rows point at a parent that doesn't exist. */
export function countForeignKeyProblems(db: RawExecutor): number {
  return db.all(sql`PRAGMA foreign_key_check`).length;
}

export function userExists(db: Executor, id: string): boolean {
  return (
    db.select({ id: users.id }).from(users).where(eq(users.id, id)).get() !==
    undefined
  );
}

/** A ledger's rows of each kind, soft-deleted ones included (what a merge carries over). */
export function listLedgerCategories(db: Executor, ledgerId: string) {
  return db
    .select()
    .from(categories)
    .where(eq(categories.ledgerId, ledgerId))
    .all();
}

export function listLedgerExpenses(db: Executor, ledgerId: string) {
  return db
    .select()
    .from(expenses)
    .where(eq(expenses.ledgerId, ledgerId))
    .all();
}

export function listLedgerIncomes(db: Executor, ledgerId: string) {
  return db.select().from(incomes).where(eq(incomes.ledgerId, ledgerId)).all();
}

/** A user's goals, deleted ones included. */
export function listUserGoals(db: Executor, userId: string) {
  return db.select().from(goals).where(eq(goals.createdBy, userId)).all();
}

/** Every entry of a user's goals, deleted ones included. */
export function listUserGoalEntries(db: Executor, userId: string) {
  const owned = db
    .select({ id: goals.id })
    .from(goals)
    .where(eq(goals.createdBy, userId));
  return db
    .select()
    .from(goalEntries)
    .where(inArray(goalEntries.goalId, owned))
    .all();
}

export function getExpenseById(db: Executor, id: string) {
  return db.select().from(expenses).where(eq(expenses.id, id)).get();
}

export function getIncomeById(db: Executor, id: string) {
  return db.select().from(incomes).where(eq(incomes.id, id)).get();
}

export function getCategoryById(db: Executor, id: string) {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

export function getGoalById(db: Executor, id: string) {
  return db.select().from(goals).where(eq(goals.id, id)).get();
}

export function getGoalEntryById(db: Executor, id: string) {
  return db.select().from(goalEntries).where(eq(goalEntries.id, id)).get();
}

export function listSettings(db: Executor) {
  return db.select().from(settings).all();
}

/** The earliest date of a live (not deleted) expense or income in a ledger, if any. */
export function earliestEntryDate(
  db: Executor,
  ledgerId: string,
): string | null {
  const earliest = (table: typeof expenses | typeof incomes) =>
    db
      .select({ date: min(table.date) })
      .from(table)
      .where(and(eq(table.ledgerId, ledgerId), isNull(table.deletedAt)))
      .get()?.date ?? null;
  const dates = [earliest(expenses), earliest(incomes)].filter(
    (date): date is string => date !== null,
  );
  return dates.length > 0 ? dates.sort()[0] : null;
}

/**
 * Whether there's any expense, income or goal, deleted ones included (worth backing up).
 */
export function hasEntries(db: Executor): boolean {
  return (
    db.select({ id: expenses.id }).from(expenses).limit(1).get() !==
      undefined ||
    db.select({ id: incomes.id }).from(incomes).limit(1).get() !== undefined ||
    db.select({ id: goals.id }).from(goals).limit(1).get() !== undefined
  );
}
