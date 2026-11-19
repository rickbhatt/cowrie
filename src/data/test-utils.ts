/*
 * Test-only: a migrated, seeded in-memory database plugged into the data layer.
 * Never import this from app code (it pulls in node:sqlite).
 */
import { seedDatabase } from "@/db/seed";
import { createTestDb } from "@/db/test-db";

import { setDatabase } from "./database";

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
