import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import type { CategoryColor, GoalPause, LedgerIcon } from "@/types";

import { LEDGER_ROLES } from "../../domain/entries";
import { id, timestamps } from "./columns";
import { users } from "./users.models";

/**
 * A book of entries. The seed creates one, "Personal". `is_personal` marks each user's own
 * ledger: set at seed and never changed, one per owner, never shared or deleted. Only its
 * cycles fill goals automatically (goals belong to the user, not a ledger). `cycle_start_day` is the day of the month
 * monthly cycles start on (1–31; 29–31 clamp to the month's last day and come back
 * afterwards). It's set automatically from the cycles' ranges and never shown as a setting.
 *
 * What a ledger tracks is three switches, changed only by its owner: `uses_cycles`,
 * `tracks_income` and `tracks_budget`. Turning one off hides its data and never deletes it.
 * `icon` is a `LedgerIcon` key and `color` a `CategoryColor` hue key; the defaults are the
 * Personal ledger's look.
 *
 * `goal_pauses` (Personal only) lists when goals weren't being filled because Cycles or
 * Income was off; cycles that finished then never count (see `src/domain/goals.ts`).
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
    usesCycles: integer("uses_cycles", { mode: "boolean" })
      .notNull()
      .default(true),
    tracksIncome: integer("tracks_income", { mode: "boolean" })
      .notNull()
      .default(true),
    tracksBudget: integer("tracks_budget", { mode: "boolean" })
      .notNull()
      .default(true),
    icon: text("icon").$type<LedgerIcon>().notNull().default("user"),
    color: text("color").$type<CategoryColor>().notNull().default("indigo"),
    goalPauses: text("goal_pauses", { mode: "json" })
      .$type<GoalPause[]>()
      .notNull()
      .default([]),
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
