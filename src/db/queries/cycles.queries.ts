import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";

import type { Cycle, CycleRow, DeletedOption, Executor } from "@/types";

import { cycles } from "../models/cycles.models";

/*
 * `listPeriods` and `getLatestPeriod` return every row. The others return cycles that have an
 * end date, leaving out an open-ended period (a ledger with Cycles off and no end date).
 */

const hasEnd = (cycle: CycleRow): cycle is Cycle => cycle.endDate !== null;

const withEnd = (cycle: CycleRow | undefined): Cycle | undefined =>
  cycle && hasEnd(cycle) ? cycle : undefined;

/** A ledger's cycles and periods, an open-ended one included, newest first. */
export function listPeriods(
  db: Executor,
  ledgerId: string,
  { includeDeleted = false }: DeletedOption = {},
): CycleRow[] {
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

/** The live row that starts last: with Cycles off, the ledger's period. */
export function getLatestPeriod(
  db: Executor,
  ledgerId: string,
): CycleRow | undefined {
  return listPeriods(db, ledgerId)[0];
}

/** A ledger's cycles that have an end date, newest first. */
export function listCycles(
  db: Executor,
  ledgerId: string,
  options?: DeletedOption,
): Cycle[] {
  return listPeriods(db, ledgerId, options).filter(hasEnd);
}

/** One cycle, soft-deleted or not. */
export function getCycle(db: Executor, id: string) {
  return withEnd(db.select().from(cycles).where(eq(cycles.id, id)).get());
}

/** The live cycle containing a date, if there is one. */
export function getCycleForDate(db: Executor, ledgerId: string, date: string) {
  return withEnd(
    db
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
      .get(),
  );
}

/** The live cycle ending on a date (the one right before a cycle starting the next day). */
export function getCycleEndingOn(db: Executor, ledgerId: string, date: string) {
  return withEnd(
    db
      .select()
      .from(cycles)
      .where(
        and(
          eq(cycles.ledgerId, ledgerId),
          isNull(cycles.deletedAt),
          eq(cycles.endDate, date),
        ),
      )
      .get(),
  );
}
