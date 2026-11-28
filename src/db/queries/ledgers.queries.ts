import { eq } from "drizzle-orm";

import type { Executor } from "@/types";

import { ledgers } from "../models/ledgers.models";

export function getLedger(db: Executor, id: string) {
  return db.select().from(ledgers).where(eq(ledgers.id, id)).get();
}
