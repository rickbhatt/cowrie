import { sql } from "drizzle-orm";
import { integer, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

/*
 * Column helpers shared by the models. Kept free of Expo imports: drizzle-kit loads the
 * schema in plain Node to generate migrations.
 */

/** UUID primary key. Callers pass the id (`newId()` from `@/db/id`), never auto-increment. */
export const id = () => text("id").primaryKey();

/** Epoch milliseconds, read back as `Date`. */
export const timestamp = (name: string) =>
  integer(name, { mode: "timestamp_ms" });

/** `created_at`, `updated_at`, `deleted_at` (soft delete) on every synced row. */
export const timestamps = {
  createdAt: timestamp("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
  deletedAt: timestamp("deleted_at"),
};

/** A calendar date as `YYYY-MM-DD` text: sortable, and free of time zones. */
export const calendarDate = (name: string) => text(name).notNull();

/** SQL check that a calendar date column is shaped `YYYY-MM-DD`. */
export const isCalendarDate = (column: AnySQLiteColumn) =>
  sql`${column} GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'`;

/** Money in integer paise. */
export const paise = (name: string) => integer(name).notNull();
