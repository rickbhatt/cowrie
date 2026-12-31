import { primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { SYNCED_TABLES } from "../../domain/entries";
import { timestamp } from "./columns";

/*
 * What this phone knows about syncing shared ledgers. Device-local, like settings: never
 * sent to the server, so no ids or timestamps of their own.
 */

/**
 * The ledgers this phone syncs: shared ones only, never Personal. `cursor` is how far their
 * changes have been pulled (a server `synced_at`, kept as the server wrote it: it has
 * microseconds); null = pull everything.
 */
export const syncLedgers = sqliteTable("sync_ledgers", {
  ledgerId: text("ledger_id").primaryKey(),
  cursor: text("cursor"),
});

/**
 * Rows changed here that the server doesn't have yet, one line per row however often it
 * changes: a push reads the row itself. Filled by SQLite triggers (migration
 * `0009_sync_triggers`) on every write to a ledger in `sync_ledgers`, so no write can forget
 * to. A migration that recreates one of those tables drops its triggers and must add them
 * back. `row_id` is the row's id (a member's user id); `changed_at` is its `updated_at`, so a
 * row edited again during a push stays.
 */
export const syncOutbox = sqliteTable(
  "sync_outbox",
  {
    tableName: text("table_name", { enum: SYNCED_TABLES }).notNull(),
    ledgerId: text("ledger_id").notNull(),
    rowId: text("row_id").notNull(),
    changedAt: timestamp("changed_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.tableName, t.ledgerId, t.rowId] })],
);
