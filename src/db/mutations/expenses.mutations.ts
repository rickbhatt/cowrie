import { and, eq, inArray, isNull } from "drizzle-orm";

import type { Executor, ExpenseChanges, NewExpense } from "@/types";

import { expenses } from "../models/expenses.models";
import { restore, softDelete } from "./soft-delete";

export function insertExpense(db: Executor, values: NewExpense): void {
  db.insert(expenses).values(values).run();
}

/** Returns false if the expense doesn't exist. */
export function updateExpense(
  db: Executor,
  id: string,
  changes: ExpenseChanges,
): boolean {
  return (
    db.update(expenses).set(changes).where(eq(expenses.id, id)).run().changes >
    0
  );
}

/** Moves a ledger's live expenses from one category to another. Returns how many moved. */
export function moveCategoryExpenses(
  db: Executor,
  ledgerId: string,
  fromCategoryId: string,
  toCategoryId: string,
): number {
  return db
    .update(expenses)
    .set({ categoryId: toCategoryId })
    .where(
      and(
        eq(expenses.ledgerId, ledgerId),
        eq(expenses.categoryId, fromCategoryId),
        isNull(expenses.deletedAt),
      ),
    )
    .run().changes;
}

export const softDeleteExpense = (db: Executor, id: string, at?: Date) =>
  softDelete(db, expenses, id, at);

export const restoreExpense = (db: Executor, id: string) =>
  restore(db, expenses, id);

/** Deletes expenses outright (dev sample data only; real deletes are soft). */
export function purgeExpenses(db: Executor, ids: readonly string[]): void {
  if (ids.length === 0) return;
  db.delete(expenses)
    .where(inArray(expenses.id, [...ids]))
    .run();
}
