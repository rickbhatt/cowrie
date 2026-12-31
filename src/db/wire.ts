import { getTableColumns } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";

import type { WireRow, WireTable } from "@/types";

import * as schema from "./schema";

/*
 * A shared ledger's rows as the server has them: Postgres column names, times as ISO text.
 * Everything else (paise, calendar dates, ids) is the same on both sides.
 */

/** Each server table's model on the phone. */
export const WIRE_TABLES = {
  users: schema.users,
  ledgers: schema.ledgers,
  ledger_members: schema.ledgerMembers,
  categories: schema.categories,
  cycles: schema.cycles,
  incomes: schema.incomes,
  expenses: schema.expenses,
} satisfies Record<WireTable, SQLiteTable>;

/** Postgres writes microseconds; a `Date` has milliseconds, and not every parser takes more. */
export function parseServerTime(text: string): Date {
  return new Date(text.replace(/(\.\d{3})\d+/, "$1"));
}

/** A stored row as the server takes it. Phone-only columns (JSON: `goal_pauses`) stay here. */
export function toWire(
  table: WireTable,
  row: Record<string, unknown>,
): WireRow {
  const wire: WireRow = {};
  for (const [key, column] of Object.entries(
    getTableColumns(WIRE_TABLES[table]),
  )) {
    if (column.dataType === "json") continue;
    const value = row[key];
    wire[column.name] =
      value instanceof Date ? value.toISOString() : (value as WireRow[string]);
  }
  return wire;
}

/** A row from the server as this phone stores it. Columns the phone doesn't have are dropped. */
export function fromWire(
  table: WireTable,
  wire: WireRow,
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(
    getTableColumns(WIRE_TABLES[table]),
  )) {
    const value = wire[column.name];
    if (value === undefined) continue;
    row[key] =
      column.dataType === "date" && typeof value === "string"
        ? parseServerTime(value)
        : value;
  }
  return row;
}
