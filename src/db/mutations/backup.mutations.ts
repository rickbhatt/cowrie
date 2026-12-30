import { sql } from "drizzle-orm";

import type {
  Category,
  Executor,
  Expense,
  Goal,
  GoalEntry,
  Income,
  Ledger,
  RawExecutor,
} from "@/types";

import { categories } from "../models/categories.models";
import { expenses } from "../models/expenses.models";
import { goalEntries, goals } from "../models/goals.models";
import { incomes } from "../models/incomes.models";
import { ledgers } from "../models/ledgers.models";

/*
 * Merging rows into a restored backup: each row is written whole, timestamps included (an
 * explicit `updated_at` isn't replaced by "now"), inserted or replacing the row with its id.
 */

export function putLedger(db: Executor, row: Ledger): void {
  db.insert(ledgers)
    .values(row)
    .onConflictDoUpdate({ target: ledgers.id, set: row })
    .run();
}

export function putCategory(db: Executor, row: Category): void {
  db.insert(categories)
    .values(row)
    .onConflictDoUpdate({ target: categories.id, set: row })
    .run();
}

export function putExpense(db: Executor, row: Expense): void {
  db.insert(expenses)
    .values(row)
    .onConflictDoUpdate({ target: expenses.id, set: row })
    .run();
}

export function putIncome(db: Executor, row: Income): void {
  db.insert(incomes)
    .values(row)
    .onConflictDoUpdate({ target: incomes.id, set: row })
    .run();
}

export function putGoal(db: Executor, row: Goal): void {
  db.insert(goals)
    .values(row)
    .onConflictDoUpdate({ target: goals.id, set: row })
    .run();
}

export function putGoalEntry(db: Executor, row: GoalEntry): void {
  db.insert(goalEntries)
    .values(row)
    .onConflictDoUpdate({ target: goalEntries.id, set: row })
    .run();
}

/**
 * Folds any write-ahead log back into the file and keeps it that way, so the database is
 * one file that can be moved (a backup about to replace the live database).
 */
export function setSingleFileJournal(db: RawExecutor): void {
  db.run(sql`PRAGMA journal_mode = DELETE`);
}
