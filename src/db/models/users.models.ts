import { sqliteTable, text } from "drizzle-orm/sqlite-core";

import { id, timestamps } from "./columns";

/** People who can write entries. Phase 1 has one local user, seeded on first launch. */
export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  ...timestamps,
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
