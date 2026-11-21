import { eq, inArray } from "drizzle-orm";

import { incomes, type NewIncome } from "../models/incomes.models";
import type { Executor } from "../types";
import { restore, softDelete } from "./soft-delete";

export type IncomeChanges = Partial<
  Pick<NewIncome, "amountPaise" | "date" | "note">
>;

export function insertIncome(db: Executor, values: NewIncome): void {
  db.insert(incomes).values(values).run();
}

/** Returns false if the income doesn't exist. */
export function updateIncome(
  db: Executor,
  id: string,
  changes: IncomeChanges,
): boolean {
  return (
    db.update(incomes).set(changes).where(eq(incomes.id, id)).run().changes > 0
  );
}

export const softDeleteIncome = (db: Executor, id: string, at?: Date) =>
  softDelete(db, incomes, id, at);

export const restoreIncome = (db: Executor, id: string) =>
  restore(db, incomes, id);

/** Deletes incomes outright (dev sample data only; the app soft-deletes). */
export function purgeIncomes(db: Executor, ids: readonly string[]): void {
  if (ids.length === 0) return;
  db.delete(incomes)
    .where(inArray(incomes.id, [...ids]))
    .run();
}
