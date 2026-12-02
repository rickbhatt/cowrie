import { and, eq, isNull } from "drizzle-orm";

import type {
  Executor,
  GoalChanges,
  GoalEntryChanges,
  NewGoal,
  NewGoalEntry,
} from "@/types";

import { goalEntries, goals } from "../models/goals.models";
import { softDelete } from "./soft-delete";

export function insertGoal(db: Executor, values: NewGoal): void {
  db.insert(goals).values(values).run();
}

/** Returns false if the goal doesn't exist. */
export function updateGoal(
  db: Executor,
  id: string,
  changes: GoalChanges,
): boolean {
  return (
    db.update(goals).set(changes).where(eq(goals.id, id)).run().changes > 0
  );
}

/** Soft-deletes a goal and its live entries. Returns false if there was no live goal. */
export function softDeleteGoal(
  db: Executor,
  id: string,
  at: Date = new Date(),
): boolean {
  if (!softDelete(db, goals, id, at)) return false;
  db.update(goalEntries)
    .set({ deletedAt: at })
    .where(and(eq(goalEntries.goalId, id), isNull(goalEntries.deletedAt)))
    .run();
  return true;
}

export function insertGoalEntry(db: Executor, values: NewGoalEntry): void {
  db.insert(goalEntries).values(values).run();
}

/** Returns false if the entry doesn't exist. */
export function updateGoalEntry(
  db: Executor,
  id: string,
  changes: GoalEntryChanges,
): boolean {
  return (
    db.update(goalEntries).set(changes).where(eq(goalEntries.id, id)).run()
      .changes > 0
  );
}

export const softDeleteGoalEntry = (db: Executor, id: string, at?: Date) =>
  softDelete(db, goalEntries, id, at);
