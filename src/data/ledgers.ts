import { getLatestPeriod } from "@/db/queries/cycles.queries";
import * as queries from "@/db/queries/ledgers.queries";
import { ledgerView } from "@/domain/ledger-view";
import type { Executor, Ledger, LedgerView } from "@/types";

import { getDatabase } from "./database";
import { NotFoundError } from "./errors";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

export function readActiveLedger(db: Executor): Ledger {
  const { ledgerId } = getSession(db);
  const ledger = queries.getLedger(db, ledgerId);
  if (!ledger) throw new Error(`The active ledger ${ledgerId} is missing`);
  return ledger;
}

/** A live ledger the local user is in, to write an entry to. Throws a NotFoundError if not. */
export function readMemberLedger(db: Executor, id: string): Ledger {
  const { userId } = getSession(db);
  const ledger = queries.listMemberLedgers(db, userId).find((l) => l.id === id);
  if (!ledger) throw new NotFoundError("Ledger", id);
  return ledger;
}

/**
 * The local user's Personal ledger (`is_personal`), whichever ledger is active. Its cycles
 * are the only ones that fill goals automatically.
 */
export function readPersonalLedger(db: Executor): Ledger {
  const { userId } = getSession(db);
  const ledger = queries.getPersonalLedger(db, userId);
  if (!ledger) throw new Error(`User ${userId} has no Personal ledger`);
  return ledger;
}

/**
 * Whether the Personal ledger fills goals: a finished cycle's savings need both its cycles
 * and its income, so with either switch off goals only take manual money.
 */
export function fillsGoals(
  personal: Pick<Ledger, "usesCycles" | "tracksIncome">,
): boolean {
  return personal.usesCycles && personal.tracksIncome;
}

/** The ledger the tabs show and entries are written to. */
export function getActiveLedger(): Ledger {
  return readActiveLedger(getDatabase());
}

export function readLedgerView(db: Executor): LedgerView {
  const ledger = readActiveLedger(db);
  return ledgerView({
    usesCycles: ledger.usesCycles,
    tracksIncome: ledger.tracksIncome,
    tracksBudget: ledger.tracksBudget,
    hasEndDate: (getLatestPeriod(db, ledger.id)?.endDate ?? null) !== null,
  });
}

/** What the screens show for the active ledger, from its switches. */
export function getLedgerView(): LedgerView {
  return readLedgerView(getDatabase());
}

/** `getLedgerView`, live. Screens branch on this, never on the ledger's switches. */
export function useLedgerView(): LedgerView {
  return useLiveQuery(["ledgers", "cycles", "settings"], readLedgerView, []);
}

/** The active ledger, live. */
export function useActiveLedger(): Ledger {
  return useLiveQuery(["ledgers", "settings"], readActiveLedger, []);
}
