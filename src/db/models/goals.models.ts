import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

import type { CategoryColor, CategoryIcon } from "@/types";

import { GOAL_ENTRY_KINDS } from "../../domain/goals";
import {
  calendarDate,
  id,
  isCalendarDate,
  paise,
  timestamp,
  timestamps,
} from "./columns";
import { ledgers } from "./ledgers.models";
import { users } from "./users.models";

/**
 * Savings goals, per ledger (see `src/domain/goals.ts`). Every finished cycle from
 * `counts_from` on counts toward every goal until it's marked achieved (`achieved_at`).
 * `target_reached_at` is set the first time progress reaches the target, so "Goal reached"
 * is told once. `icon` and `color` use the category keys.
 */
export const goals = sqliteTable(
  "goals",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    name: text("name").notNull(),
    icon: text("icon").$type<CategoryIcon>().notNull(),
    color: text("color").$type<CategoryColor>().notNull(),
    targetPaise: paise("target_paise"),
    targetDate: text("target_date"),
    startingPaise: paise("starting_paise").default(0),
    countsFrom: calendarDate("counts_from"),
    achievedAt: timestamp("achieved_at"),
    targetReachedAt: timestamp("target_reached_at"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index("goals_ledger_order_idx")
      .on(t.ledgerId, t.sortOrder)
      .where(sql`${t.deletedAt} IS NULL`),
    check("goals_target_positive", sql`${t.targetPaise} > 0`),
    check("goals_starting_not_negative", sql`${t.startingPaise} >= 0`),
    check(
      "goals_target_date_format",
      sql`${t.targetDate} IS NULL OR ${isCalendarDate(t.targetDate)}`,
    ),
    check("goals_counts_from_format", isCalendarDate(t.countsFrom)),
  ],
);

/**
 * A goal's own entries. `cycle`: replaces one finished cycle's amount for this goal only,
 * dated with that cycle's start (entries belong to cycles by date, never by foreign key);
 * the data layer keeps one live override per goal and cycle. `manual`: a one-off deposit,
 * or a withdrawal (negative). Amounts may be negative; only a manual one can't be 0.
 */
export const goalEntries = sqliteTable(
  "goal_entries",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    goalId: text("goal_id")
      .notNull()
      .references(() => goals.id),
    kind: text("kind", { enum: GOAL_ENTRY_KINDS }).notNull(),
    date: calendarDate("date"),
    amountPaise: paise("amount_paise"),
    note: text("note"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index("goal_entries_goal_date_idx")
      .on(t.goalId, t.date)
      .where(sql`${t.deletedAt} IS NULL`),
    index("goal_entries_ledger_idx").on(t.ledgerId),
    check("goal_entries_kind", sql`${t.kind} IN ('cycle', 'manual')`),
    check("goal_entries_date_format", isCalendarDate(t.date)),
    check(
      "goal_entries_manual_not_zero",
      sql`${t.kind} <> 'manual' OR ${t.amountPaise} <> 0`,
    ),
  ],
);
