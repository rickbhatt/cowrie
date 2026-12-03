import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { LEDGER_ROLES } from "../../domain/entries";
import { id, timestamps } from "./columns";
import { users } from "./users.models";

/**
 * A book of entries. Phase 1 has one, "Personal". `is_personal` marks each user's own
 * ledger: set at seed and never changed, one per owner, never shared or deleted. Only its
 * cycles fill goals automatically (goals belong to the user, not a ledger). `cycle_start_day` is the day of the month
 * monthly cycles start on (1–31; 29–31 clamp to the month's last day and come back
 * afterwards). It's set automatically from the cycles' ranges and never shown as a setting.
 */
export const ledgers = sqliteTable(
  "ledgers",
  {
    id: id(),
    name: text("name").notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    isPersonal: integer("is_personal", { mode: "boolean" })
      .notNull()
      .default(false),
    cycleStartDay: integer("cycle_start_day").notNull().default(1),
    currency: text("currency").notNull().default("INR"),
    ...timestamps,
  },
  (t) => [
    check("ledgers_cycle_start_day", sql`${t.cycleStartDay} BETWEEN 1 AND 31`),
    uniqueIndex("ledgers_personal_owner_idx")
      .on(t.ownerId)
      .where(sql`${t.isPersonal} = 1`),
  ],
);

export const ledgerMembers = sqliteTable(
  "ledger_members",
  {
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role", { enum: LEDGER_ROLES }).notNull(),
    joinedAt: integer("joined_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.ledgerId, t.userId] }),
    check("ledger_members_role", sql`${t.role} IN ('owner', 'member')`),
  ],
);
