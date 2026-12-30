import { sqliteTable, text } from "drizzle-orm/sqlite-core";

import { id, timestamps } from "./columns";

/**
 * People who can write entries. One is the local user, seeded on first
 * launch; signing in gives it the account's id (`adoptLocalUser`).
 */
export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  ...timestamps,
});
