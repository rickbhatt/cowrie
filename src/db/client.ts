import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";

// The schema has no tables yet; this disable goes stale (and ESLint reports
// it) once schema.ts exports one, so remove it then.
// eslint-disable-next-line import/namespace
import * as schema from "./schema";

export const DATABASE_NAME = "wallettrace.db";

// enableChangeListener lets drizzle's useLiveQuery re-run when tables change.
export const expoDb = openDatabaseSync(DATABASE_NAME, {
  enableChangeListener: true,
});

expoDb.execSync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

export const db = drizzle(expoDb, { schema });
