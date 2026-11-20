import { eq, inArray } from "drizzle-orm";

import { expenses, type NewExpense } from "../models/expenses.models";
import type { Executor } from "../types";
import { restore, softDelete } from "./soft-delete";

export type ExpenseChanges = Partial<
  Pick<
    NewExpense,
    "amountPaise" | "date" | "categoryId" | "paymentMethod" | "note"
  >
>;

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
