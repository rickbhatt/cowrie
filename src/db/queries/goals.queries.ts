import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";

import type { DeletedOption, Executor } from "@/types";

import { goalEntries, goals } from "../models/goals.models";

/** A user's goals in their display order. */
export function listGoals(
  db: Executor,
  userId: string,
  { includeDeleted = false }: DeletedOption = {},
) {
  return db
    .select()
    .from(goals)
    .where(
      and(
        eq(goals.createdBy, userId),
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

/** The next free sort position among a user's goals (after every live goal). */
export function nextGoalSortOrder(db: Executor, userId: string): number {
  return (
    db
      .select({
        next: sql<number>`coalesce(max(${goals.sortOrder}) + 1, 0)`.mapWith(
          Number,
        ),
      })
      .from(goals)
      .where(and(eq(goals.createdBy, userId), isNull(goals.deletedAt)))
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

/** Every live entry of a user's goals, in the same order (all goals at once). */
export function listUserGoalEntries(db: Executor, userId: string) {
  const owned = db
    .select({ id: goals.id })
    .from(goals)
    .where(eq(goals.createdBy, userId));
  return db
    .select()
    .from(goalEntries)
    .where(
      and(inArray(goalEntries.goalId, owned), isNull(goalEntries.deletedAt)),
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
