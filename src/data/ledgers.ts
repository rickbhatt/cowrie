import * as queries from "@/db/queries/ledgers.queries";
import type { Executor, Ledger } from "@/types";

import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

export function readActiveLedger(db: Executor): Ledger {
  const { ledgerId } = getSession(db);
  const ledger = queries.getLedger(db, ledgerId);
  if (!ledger) throw new Error(`The active ledger ${ledgerId} is missing`);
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

/** The ledger entries are written to ("Personal" in Phase 1). */
export function getActiveLedger(): Ledger {
  return readActiveLedger(getDatabase());
}

/** The active ledger, live. */
export function useActiveLedger(): Ledger {
  return useLiveQuery(["ledgers", "settings"], readActiveLedger, []);
}
