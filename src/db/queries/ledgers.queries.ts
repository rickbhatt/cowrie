import { and, eq } from "drizzle-orm";

import type { Executor } from "@/types";

import { ledgers } from "../models/ledgers.models";

export function getLedger(db: Executor, id: string) {
  return db.select().from(ledgers).where(eq(ledgers.id, id)).get();
}

/** A user's Personal ledger (`is_personal`; one per owner). */
export function getPersonalLedger(db: Executor, ownerId: string) {
  return db
    .select()
    .from(ledgers)
    .where(and(eq(ledgers.ownerId, ownerId), eq(ledgers.isPersonal, true)))
    .get();
}
