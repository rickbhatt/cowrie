import { sql } from "drizzle-orm";
import { check, index, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { PAYMENT_METHODS } from "../../domain/entries";
import { categories } from "./categories.models";
import {
  calendarDate,
  id,
  isCalendarDate,
  paise,
  timestamps,
} from "./columns";
import { ledgers } from "./ledgers.models";
import { users } from "./users.models";

/** Expense entries: the app's main data. They belong to a cycle by date. */
export const expenses = sqliteTable(
  "expenses",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    amountPaise: paise("amount_paise"),
    date: calendarDate("date"),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    paymentMethod: text("payment_method", { enum: PAYMENT_METHODS }).notNull(),
    note: text("note"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index("expenses_ledger_date_idx")
      .on(t.ledgerId, t.date)
      .where(sql`${t.deletedAt} IS NULL`),
    index("expenses_category_idx").on(t.categoryId),
    check("expenses_amount_positive", sql`${t.amountPaise} > 0`),
    check("expenses_date_format", isCalendarDate(t.date)),
    check(
      "expenses_payment_method",
      sql`${t.paymentMethod} IN ('upi', 'cash', 'card', 'bank')`,
    ),
  ],
);

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
