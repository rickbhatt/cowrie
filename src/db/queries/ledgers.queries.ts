import { and, asc, eq, isNull } from "drizzle-orm";

import type { DeletedOption, Executor } from "@/types";

import { ledgerMembers, ledgers } from "../models/ledgers.models";
import { users } from "../models/users.models";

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

/** The live ledgers a user is a member of (their own ones too), oldest first. */
export function listMemberLedgers(db: Executor, userId: string) {
  return db
    .select({ ledger: ledgers })
    .from(ledgers)
    .innerJoin(ledgerMembers, eq(ledgerMembers.ledgerId, ledgers.id))
    .where(
      and(
        eq(ledgerMembers.userId, userId),
        isNull(ledgerMembers.deletedAt),
        isNull(ledgers.deletedAt),
      ),
    )
    .orderBy(asc(ledgers.createdAt))
    .all()
    .map((row) => row.ledger);
}

/** The ledgers a user owns, oldest first; live ones only unless asked. */
export function listOwnedLedgers(
  db: Executor,
  ownerId: string,
  { includeDeleted = false }: DeletedOption = {},
) {
  return db
    .select()
    .from(ledgers)
    .where(
      and(
        eq(ledgers.ownerId, ownerId),
        includeDeleted ? undefined : isNull(ledgers.deletedAt),
      ),
    )
    .orderBy(asc(ledgers.createdAt))
    .all();
}

/** The people in a ledger now, with their names, in the order they joined. */
export function listLedgerPeople(db: Executor, ledgerId: string) {
  return db
    .select({
      userId: ledgerMembers.userId,
      name: users.name,
      role: ledgerMembers.role,
      joinedAt: ledgerMembers.joinedAt,
    })
    .from(ledgerMembers)
    .innerJoin(users, eq(users.id, ledgerMembers.userId))
    .where(
      and(
        eq(ledgerMembers.ledgerId, ledgerId),
        isNull(ledgerMembers.deletedAt),
      ),
    )
    .orderBy(asc(ledgerMembers.joinedAt))
    .all();
}
