import { sql } from "drizzle-orm";

import type { Category, Executor, Expense, Income, RawExecutor } from "@/types";

import { categories } from "../models/categories.models";
import { expenses } from "../models/expenses.models";
import { incomes } from "../models/incomes.models";

/*
 * Merging rows into a restored backup: each row is written whole, timestamps included (an
 * explicit `updated_at` isn't replaced by "now"), inserted or replacing the row with its id.
 */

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

/**
 * Folds any write-ahead log back into the file and keeps it that way, so the database is
 * one file that can be moved (a backup about to replace the live database).
 */
export function setSingleFileJournal(db: RawExecutor): void {
  db.run(sql`PRAGMA journal_mode = DELETE`);
}
