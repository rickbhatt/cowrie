import { sql } from "drizzle-orm";
import {
  check,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { calendarDate, id, isCalendarDate, timestamps } from "./columns";
import { ledgers } from "./ledgers.models";

/**
 * A money cycle: a date range, both dates inclusive. Each new cycle repeats the range of
 * the one before it (see `src/domain/cycles.ts`).
 * Entries belong to a cycle by date, never by foreign key. `budget_paise` is the soft
 * ceiling; null means no budget. `end_date` is null only for the single period of a ledger
 * with Cycles off and no end date; a repeating cycle always has one.
 */
export const cycles = sqliteTable(
  "cycles",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    startDate: calendarDate("start_date"),
    endDate: text("end_date"),
    budgetPaise: integer("budget_paise"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("cycles_ledger_start_idx")
      .on(t.ledgerId, t.startDate)
      .where(sql`${t.deletedAt} IS NULL`),
    check("cycles_start_date_format", isCalendarDate(t.startDate)),
    check(
      "cycles_end_date_format",
      sql`${t.endDate} IS NULL OR ${isCalendarDate(t.endDate)}`,
    ),
    check(
      "cycles_dates_order",
      sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.startDate}`,
    ),
    check(
      "cycles_budget_positive",
      sql`${t.budgetPaise} IS NULL OR ${t.budgetPaise} > 0`,
    ),
  ],
);
