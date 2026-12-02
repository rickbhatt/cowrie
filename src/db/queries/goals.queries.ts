import { and, asc, eq, isNull, sql } from "drizzle-orm";

import type { DeletedOption, Executor } from "@/types";

import { goalEntries, goals } from "../models/goals.models";

/** A ledger's goals in their display order. */
export function listGoals(
  db: Executor,
  ledgerId: string,
  { includeDeleted = false }: DeletedOption = {},
) {
  return db
    .select()
    .from(goals)
    .where(
      and(
        eq(goals.ledgerId, ledgerId),
        includeDeleted ? undefined : isNull(goals.deletedAt),
      ),
    )
    .orderBy(asc(goals.sortOrder), asc(goals.createdAt))
    .all();
}

/** One goal, soft-deleted or not. */
export function getGoal(db: Executor, id: string) {
  return db.select().from(goals).where(eq(goals.id, id)).get();
}

/** The next free sort position in a ledger (after every live goal). */
export function nextGoalSortOrder(db: Executor, ledgerId: string): number {
  return (
    db
      .select({
        next: sql<number>`coalesce(max(${goals.sortOrder}) + 1, 0)`.mapWith(
          Number,
        ),
      })
      .from(goals)
      .where(and(eq(goals.ledgerId, ledgerId), isNull(goals.deletedAt)))
      .get()?.next ?? 0
  );
}

/**
 * A goal's entries, oldest first: by date, then by when they last changed, so the latest
 * of several overrides for one cycle comes last (and wins in `countedCycles`).
 */
export function listGoalEntries(
  db: Executor,
  goalId: string,
  { includeDeleted = false }: DeletedOption = {},
) {
  return db
    .select()
    .from(goalEntries)
    .where(
      and(
        eq(goalEntries.goalId, goalId),
        includeDeleted ? undefined : isNull(goalEntries.deletedAt),
      ),
    )
    .orderBy(asc(goalEntries.date), asc(goalEntries.updatedAt))
    .all();
}

/** Every live goal entry in a ledger, in the same order (all goals at once). */
export function listLedgerGoalEntries(db: Executor, ledgerId: string) {
  return db
    .select()
    .from(goalEntries)
    .where(
      and(eq(goalEntries.ledgerId, ledgerId), isNull(goalEntries.deletedAt)),
    )
    .orderBy(asc(goalEntries.date), asc(goalEntries.updatedAt))
    .all();
}

/** One goal entry, soft-deleted or not. */
export function getGoalEntry(db: Executor, id: string) {
  return db.select().from(goalEntries).where(eq(goalEntries.id, id)).get();
}

/** A goal's live `cycle` override for the cycle starting on `cycleStart`, if any. */
export function getCycleOverride(
  db: Executor,
  goalId: string,
  cycleStart: string,
) {
  return db
    .select()
    .from(goalEntries)
    .where(
      and(
        eq(goalEntries.goalId, goalId),
        eq(goalEntries.kind, "cycle"),
        eq(goalEntries.date, cycleStart),
        isNull(goalEntries.deletedAt),
      ),
    )
    .get();
}
