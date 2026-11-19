import { eq } from "drizzle-orm";

import { ledgers } from "../models/ledgers.models";
import type { Executor } from "../types";

export function getLedger(db: Executor, id: string) {
  return db.select().from(ledgers).where(eq(ledgers.id, id)).get();
}
