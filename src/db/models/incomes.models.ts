import { sql } from "drizzle-orm";
import { check, index, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { INCOME_TYPES } from "../../domain/entries";
import {
  calendarDate,
  id,
  isCalendarDate,
  paise,
  timestamps,
} from "./columns";
import { ledgers } from "./ledgers.models";
import { users } from "./users.models";

/** Income entries. A cycle's income is the sum of those dated inside it. */
export const incomes = sqliteTable(
  "incomes",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    amountPaise: paise("amount_paise"),
    date: calendarDate("date"),
    type: text("type", { enum: INCOME_TYPES }).notNull(),
    note: text("note"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index("incomes_ledger_date_idx")
      .on(t.ledgerId, t.date)
      .where(sql`${t.deletedAt} IS NULL`),
    check("incomes_amount_positive", sql`${t.amountPaise} > 0`),
    check("incomes_date_format", isCalendarDate(t.date)),
    check("incomes_type", sql`${t.type} IN ('salary', 'additional')`),
  ],
);

export type Income = typeof incomes.$inferSelect;
export type NewIncome = typeof incomes.$inferInsert;
