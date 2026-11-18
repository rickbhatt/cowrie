import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { CategoryIcon } from "../../domain/entries";
import type { CategoryColor } from "../../theme/categories";
import { id, timestamps } from "./columns";
import { ledgers } from "./ledgers.models";

/**
 * Expense categories, per ledger. `icon` is a `CategoryIcon` key and `color` a
 * `CategoryColor` hue key; unknown values fall back to neutral in the UI. Hidden
 * categories stay on past expenses but leave the add sheet.
 */
export const categories = sqliteTable(
  "categories",
  {
    id: id(),
    ledgerId: text("ledger_id")
      .notNull()
      .references(() => ledgers.id),
    name: text("name").notNull(),
    icon: text("icon").$type<CategoryIcon>().notNull(),
    color: text("color").$type<CategoryColor>().notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isHidden: integer("is_hidden", { mode: "boolean" })
      .notNull()
      .default(false),
    ...timestamps,
  },
  (t) => [
    index("categories_ledger_order_idx")
      .on(t.ledgerId, t.sortOrder)
      .where(sql`${t.deletedAt} IS NULL`),
  ],
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
