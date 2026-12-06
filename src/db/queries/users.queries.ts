import { eq } from "drizzle-orm";

import type { Executor } from "@/types";

import { users } from "../models/users.models";

export function getUser(db: Executor, id: string) {
  return db.select().from(users).where(eq(users.id, id)).get();
}
