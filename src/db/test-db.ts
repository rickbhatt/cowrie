/// <reference types="node" />
/*
 * Test-only: a real SQLite database for Jest. expo-sqlite has no native module under
 * Jest, so this adapts Node's built-in `node:sqlite` to the small part of expo-sqlite's
 * `SQLiteDatabase` that drizzle's expo driver calls (prepareSync → executeSync /
 * executeForRawResultSync). Queries, transactions and migrations then run through the
 * same drizzle driver as the app. Never import this from app code.
 */
import { drizzle } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import type { SQLiteDatabase } from "expo-sqlite";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import migrations from "./migrations/migrations";
import * as schema from "./schema";

type Params = SQLInputValue[] | undefined;

function adapt(raw: DatabaseSync) {
  return {
    prepareSync(sql: string) {
      const stmt = raw.prepare(sql);
      const returnsRows = stmt.columns().length > 0;

      return {
        executeSync(params: Params) {
          if (!returnsRows) {
            const { changes, lastInsertRowid } = stmt.run(...(params ?? []));
            return {
              changes: Number(changes),
              lastInsertRowId: Number(lastInsertRowid),
              getAllSync: () => [],
              getFirstSync: () => null,
            };
          }
          const rows = stmt.all(...(params ?? []));
          return {
            changes: 0,
            lastInsertRowId: 0,
            getAllSync: () => rows,
            getFirstSync: () => rows[0] ?? null,
          };
        },
        executeForRawResultSync(params: Params) {
          stmt.setReturnArrays(true);
          const rows = stmt.all(...(params ?? []));
          stmt.setReturnArrays(false);
          return { getAllSync: () => rows };
        },
        finalizeSync() {},
      };
    },
  } as unknown as SQLiteDatabase;
}

/**
 * A database file opened as is (no pragmas, which would fail on a file that isn't a
 * database): what restore's checks see.
 */
export function openTestDbFile(path: string) {
  const raw = new DatabaseSync(path);
  const db = drizzle(adapt(raw), { schema });
  return { db, raw };
}

/** A fresh in-memory database, opened like the app's (foreign keys on). */
export function openTestDb() {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON;");
  const db = drizzle(adapt(raw), { schema });
  return { db, raw };
}

/** A fresh in-memory database with every app migration applied. */
export async function createTestDb() {
  const handle = openTestDb();
  await migrate(handle.db, migrations);
  return handle;
}
