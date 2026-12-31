import { getCycleForDate, getLatestPeriod } from "@/db/queries/cycles.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import {
  listLedgerPeople,
  listMemberLedgers,
} from "@/db/queries/ledgers.queries";
import type {
  CalendarDate,
  Executor,
  Ledger,
  LedgerOverview,
  LedgerPerson,
  Session,
} from "@/types";

import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/*
 * The user's ledgers as the Ledgers screens show them: each with its current dates, whether
 * who's in it, whether it's the active one and whether it has ended.
 */

/** Who's in a ledger: the owner, then the others as they joined. */
function readMembers(
  db: Executor,
  ledger: Ledger,
  userId: string,
): LedgerPerson[] {
  return listLedgerPeople(db, ledger.id)
    .map((person) => ({
      userId: person.userId,
      name: person.name,
      isYou: person.userId === userId,
      isOwner: person.userId === ledger.ownerId,
      joinedAt: person.joinedAt,
    }))
    .sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
}

function overviewOf(
  db: Executor,
  ledger: Ledger,
  { userId, ledgerId: activeId }: Session,
  today: CalendarDate,
): LedgerOverview {
  const period = ledger.usesCycles
    ? getCycleForDate(db, ledger.id, today)
    : getLatestPeriod(db, ledger.id);
  const end = period?.endDate ?? null;
  const hasEnded = !ledger.usesCycles && end !== null && end < today;
  return {
    ledger,
    isOwner: ledger.ownerId === userId,
    members: readMembers(db, ledger, userId),
    isActive: ledger.id === activeId,
    period,
    hasEnded,
    // With Cycles on, today always has a cycle (`ensureCycles` adds a missing one).
    takesEntries:
      ledger.usesCycles ||
      (period !== undefined && period.startDate <= today && !hasEnded),
    incomePaise: period
      ? sumIncomes(db, ledger.id, {
          from: period.startDate,
          to: end ?? undefined,
        })
      : 0,
  };
}

/** Personal first, then the running ledgers, then the ended ones; oldest first in each. */
function readLedgers(db: Executor, today: CalendarDate): LedgerOverview[] {
  const session = getSession(db);
  const rank = ({ ledger, hasEnded }: LedgerOverview) =>
    ledger.isPersonal ? 0 : hasEnded ? 2 : 1;
  return listMemberLedgers(db, session.userId)
    .map((ledger) => overviewOf(db, ledger, session, today))
    .sort((a, b) => rank(a) - rank(b));
}

/** Every ledger the user is in: Personal, then running ones, then ended ones. */
export function listLedgers(today: CalendarDate): LedgerOverview[] {
  return readLedgers(getDatabase(), today);
}

/** `listLedgers`, live. */
export function useLedgers(today: CalendarDate): LedgerOverview[] {
  return useLiveQuery(
    ["ledgers", "cycles", "incomes", "settings"],
    (db) => readLedgers(db, today),
    [today],
  );
}
