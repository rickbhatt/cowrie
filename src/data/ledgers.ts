import { updateLedger } from "@/db/mutations/ledgers.mutations";
import * as queries from "@/db/queries/ledgers.queries";
import { updateGoalPauses } from "@/domain/goals";
import type { CalendarDate, Executor, Ledger, LedgerSwitches } from "@/types";

import { getDatabase, write } from "./database";
import { assertDate, NotFoundError } from "./errors";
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

/**
 * Turns a ledger's switches on or off. Always change them here: on the Personal ledger it
 * also records since when goals aren't being filled, so savings counted before stay and
 * cycles that finish meanwhile never count.
 */
export function setLedgerSwitches(
  ledgerId: string,
  switches: Partial<LedgerSwitches>,
  today: CalendarDate,
): void {
  assertDate(today);
  write(["ledgers"], (tx) => {
    const ledger = queries.getLedger(tx, ledgerId);
    if (!ledger || ledger.deletedAt)
      throw new NotFoundError("Ledger", ledgerId);
    const goalPauses = ledger.isPersonal
      ? updateGoalPauses(
          ledger.goalPauses,
          fillsGoals({ ...ledger, ...switches }),
          today,
        )
      : ledger.goalPauses;
    updateLedger(tx, ledgerId, { ...switches, goalPauses });
  });
}

/** The ledger entries are written to ("Personal" in Phase 1). */
export function getActiveLedger(): Ledger {
  return readActiveLedger(getDatabase());
}

/** The active ledger, live. */
export function useActiveLedger(): Ledger {
  return useLiveQuery(["ledgers", "settings"], readActiveLedger, []);
}
