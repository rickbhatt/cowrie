import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";

import type { DeletedOption, Executor } from "@/types";

import { cycles } from "../models/cycles.models";

/** A ledger's cycles, newest first. */
export function listCycles(
  db: Executor,
  ledgerId: string,
  { includeDeleted = false }: DeletedOption = {},
) {
  return db
    .select()
    .from(cycles)
    .where(
      and(
        eq(cycles.ledgerId, ledgerId),
        includeDeleted ? undefined : isNull(cycles.deletedAt),
      ),
    )
    .orderBy(desc(cycles.startDate))
    .all();
}

/** One cycle, soft-deleted or not. */
export function getCycle(db: Executor, id: string) {
  return db.select().from(cycles).where(eq(cycles.id, id)).get();
}

/** The live cycle containing a date, if there is one. */
export function getCycleForDate(db: Executor, ledgerId: string, date: string) {
  return db
    .select()
    .from(cycles)
    .where(
      and(
        eq(cycles.ledgerId, ledgerId),
        isNull(cycles.deletedAt),
        lte(cycles.startDate, date),
        gte(cycles.endDate, date),
      ),
    )
    .get();
}

/** The live cycle ending on a date (the one right before a cycle starting the next day). */
export function getCycleEndingOn(db: Executor, ledgerId: string, date: string) {
  return db
    .select()
    .from(cycles)
    .where(
      and(
        eq(cycles.ledgerId, ledgerId),
        isNull(cycles.deletedAt),
        eq(cycles.endDate, date),
      ),
    )
    .get();
}
