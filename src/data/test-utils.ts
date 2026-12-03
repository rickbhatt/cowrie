/// <reference types="node" />
/*
 * Test-only: a migrated, seeded in-memory database plugged into the data layer.
 * Never import this from app code (it pulls in node:sqlite).
 */
import { mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { seedDatabase } from "@/db/seed";
import { createTestDb, openTestDbFile } from "@/db/test-db";
import { naturalCycleFor } from "@/domain/cycles";
import type { BackupFiles, CalendarDate } from "@/types";

import { ensureCycles, needsFirstCycle, startFirstCycle } from "./cycles";
import { getDatabase, setBackupFiles, setDatabase } from "./database";
import { getActiveLedger } from "./ledgers";
import { getSession } from "./session";

export async function setupData() {
  const handle = await createTestDb();
  const seed = seedDatabase(handle.db);
  setDatabase(handle.db);
  setBackupFiles(testBackupFiles(handle.raw));
  return { ...handle, ...seed };
}

let folder: string | null = null;
let fileCount = 0;

/** A new path in this test run's temp folder. */
export function tempPath(name: string): string {
  folder ??= mkdtempSync(join(tmpdir(), "cowrie-backup-"));
  return join(folder, `${++fileCount}-${name}`);
}

/**
 * Backup files on disk (node:sqlite) for tests. `replaceLive` opens the restored file and
 * makes it the data layer's database, as the app does when it restarts on it.
 */
function testBackupFiles(live: DatabaseSync): BackupFiles {
  return {
    snapshot: (fileName) => {
      const path = tempPath(fileName);
      live.prepare("VACUUM INTO ?").run(path);
      return path;
    },
    stage: (uri) => {
      const path = tempPath("restore.db");
      renameSync(uri, path);
      return path;
    },
    open: (uri) => {
      const file = openTestDbFile(uri);
      return { db: file.db, close: () => file.raw.close() };
    },
    discard: (uri) => rmSync(uri, { force: true }),
    replaceLive: (uri) => {
      const restored = openTestDbFile(uri);
      restored.raw.exec("PRAGMA foreign_keys = ON;");
      setDatabase(restored.db);
    },
  };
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
 * Adds a second ledger of the local user (not the Personal one) and makes it the active
 * ledger. Returns its id; give it rows with raw SQL.
 */
export function activateOtherLedger(
  raw: Awaited<ReturnType<typeof createTestDb>>["raw"],
): string {
  const id = "other-ledger";
  raw
    .prepare(
      `INSERT INTO ledgers (id, name, owner_id, created_at, updated_at)
       VALUES (?, 'Flat', ?, 0, 0)`,
    )
    .run(id, getSession(getDatabase()).userId);
  raw
    .prepare("UPDATE settings SET value = ? WHERE key = 'active_ledger_id'")
    .run(id);
  return id;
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
