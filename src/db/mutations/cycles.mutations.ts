import { eq, inArray } from "drizzle-orm";

import { cycles, type NewCycle } from "../models/cycles.models";
import type { Executor } from "../types";

export type CycleChanges = Partial<
  Pick<NewCycle, "startDate" | "endDate" | "budgetPaise">
>;

/*
 * Cycles are never deleted by the user: their boundaries move ("Start new cycle today",
 * a new cycle start day) and new ones are created on demand. So there's no soft delete
 * here.
 */

export function insertCycles(db: Executor, values: NewCycle[]): void {
  if (values.length > 0) db.insert(cycles).values(values).run();
}

/** Returns false if the cycle doesn't exist. */
export function updateCycle(
  db: Executor,
  id: string,
  changes: CycleChanges,
): boolean {
  return (
    db.update(cycles).set(changes).where(eq(cycles.id, id)).run().changes > 0
  );
}

/** Deletes cycle rows outright. Dev sample history only: users never delete cycles. */
export function purgeCycles(db: Executor, ids: readonly string[]): void {
  if (ids.length === 0) return;
  db.delete(cycles)
    .where(inArray(cycles.id, [...ids]))
    .run();
}
