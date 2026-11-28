import { eq } from "drizzle-orm";

import type { CategoryRowChanges, Executor, NewCategory } from "@/types";

import { categories } from "../models/categories.models";
import { restore, softDelete } from "./soft-delete";

export function insertCategory(db: Executor, values: NewCategory): void {
  db.insert(categories).values(values).run();
}

/** Returns false if the category doesn't exist. */
export function updateCategory(
  db: Executor,
  id: string,
  changes: CategoryRowChanges,
): boolean {
  return (
    db.update(categories).set(changes).where(eq(categories.id, id)).run()
      .changes > 0
  );
}

export const softDeleteCategory = (db: Executor, id: string, at?: Date) =>
  softDelete(db, categories, id, at);

export const restoreCategory = (db: Executor, id: string) =>
  restore(db, categories, id);
