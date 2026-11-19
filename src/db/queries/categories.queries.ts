import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { categories } from "../models/categories.models";
import type { DeletedOption, Executor } from "../types";

export type CategoryQuery = DeletedOption & {
  /** Hidden categories stay on past expenses but leave the add sheet. Default: included. */
  includeHidden?: boolean;
};

/** A ledger's categories in their display order. */
export function listCategories(
  db: Executor,
  ledgerId: string,
  { includeHidden = true, includeDeleted = false }: CategoryQuery = {},
) {
  return db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.ledgerId, ledgerId),
        includeHidden ? undefined : eq(categories.isHidden, false),
        includeDeleted ? undefined : isNull(categories.deletedAt),
      ),
    )
    .orderBy(asc(categories.sortOrder), asc(categories.createdAt))
    .all();
}

/** One category, soft-deleted or not. */
export function getCategory(db: Executor, id: string) {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

/** The next free sort position in a ledger (after every live category). */
export function nextCategorySortOrder(db: Executor, ledgerId: string): number {
  return (
    db
      .select({
        next: sql<number>`coalesce(max(${categories.sortOrder}) + 1, 0)`.mapWith(
          Number,
        ),
      })
      .from(categories)
      .where(
        and(eq(categories.ledgerId, ledgerId), isNull(categories.deletedAt)),
      )
      .get()?.next ?? 0
  );
}
