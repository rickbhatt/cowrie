import { and, eq, isNotNull, isNull } from "drizzle-orm";

import type { Executor, SoftDeletable } from "@/types";

/**
 * Marks a live row deleted. Returns false if there was no such live row (already deleted
 * or unknown id). `updated_at` moves too, so sync can pick the change up later.
 */
export function softDelete(
  db: Executor,
  table: SoftDeletable,
  id: string,
  at: Date = new Date(),
): boolean {
  const { changes } = db
    .update(table)
    .set({ deletedAt: at })
    .where(and(eq(table.id, id), isNull(table.deletedAt)))
    .run();
  return changes > 0;
}

/** Brings a soft-deleted row back (Undo). Returns false if it wasn't deleted. */
export function restore(
  db: Executor,
  table: SoftDeletable,
  id: string,
): boolean {
  const { changes } = db
    .update(table)
    .set({ deletedAt: null })
    .where(and(eq(table.id, id), isNotNull(table.deletedAt)))
    .run();
  return changes > 0;
}
