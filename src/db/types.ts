import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";

import type * as schema from "./schema";

/** The app's drizzle database (the expo-sqlite driver with the full schema). */
export type Db = ExpoSQLiteDatabase<typeof schema>;

/**
 * What queries and mutations run on: the database itself or a transaction. Drizzle's
 * transaction type differs from the database's, so this keeps only the builders they share.
 */
export type Executor = Pick<Db, "select" | "insert" | "update" | "delete">;

/** A date range, both ends inclusive (`YYYY-MM-DD`). Either end may be left open. */
export type DateRange = { from?: string; to?: string };

/** Soft-deleted rows are left out unless a query is asked for them. */
export type DeletedOption = { includeDeleted?: boolean };
