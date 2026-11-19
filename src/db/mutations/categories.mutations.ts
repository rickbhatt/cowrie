import { eq } from "drizzle-orm";

import { categories, type NewCategory } from "../models/categories.models";
import type { Executor } from "../types";
import { restore, softDelete } from "./soft-delete";

export type CategoryChanges = Partial<
  Pick<NewCategory, "name" | "icon" | "color" | "sortOrder" | "isHidden">
>;

export function insertCategory(db: Executor, values: NewCategory): void {
  db.insert(categories).values(values).run();
}

/** Returns false if the category doesn't exist. */
export function updateCategory(
  db: Executor,
  id: string,
  changes: CategoryChanges,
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
