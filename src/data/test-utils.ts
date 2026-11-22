/*
 * Test-only: a migrated, seeded in-memory database plugged into the data layer.
 * Never import this from app code (it pulls in node:sqlite).
 */
import { seedDatabase } from "@/db/seed";
import { createTestDb } from "@/db/test-db";
import { naturalCycleFor } from "@/domain/cycles";
import type { CalendarDate } from "@/domain/dates";

import { ensureCycles, needsFirstCycle, startFirstCycle } from "./cycles";
import { setDatabase } from "./database";
import { getActiveLedger } from "./ledgers";

export async function setupData() {
  const handle = await createTestDb();
  const seed = seedDatabase(handle.db);
  setDatabase(handle.db);
  return { ...handle, ...seed };
}

/** Rows in a table, soft-deleted ones included. */
export function countRows(
  raw: Awaited<ReturnType<typeof createTestDb>>["raw"],
  table: string,
): number {
  return (
    raw.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }
  ).n;
}

/**
 * Covers `today` with cycles. On a fresh database it first starts the calendar-month cycle
 * containing `today` from the ledger's month day, as if the user had picked it, so tests
 * can lay out history with a couple of calls.
 */
export function coverCycles(today: CalendarDate): number {
  if (!needsFirstCycle()) return ensureCycles(today);
  startFirstCycle(
    naturalCycleFor(today, getActiveLedger().cycleStartDay),
    today,
  );
  return 1 + ensureCycles(today);
}
