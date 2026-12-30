import { updateCycle } from "@/db/mutations/cycles.mutations";
import { updateLedger } from "@/db/mutations/ledgers.mutations";
import { getLatestPeriod } from "@/db/queries/cycles.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import { firstCycleFromPeriod } from "@/domain/cycles";
import { pauseFromPeriodEnd, updateGoalPauses } from "@/domain/goals";
import type { CalendarDate, Executor, Ledger, LedgerSwitches } from "@/types";

import { insertMissingCycles, removeCyclesAfter } from "./cycles";
import { write } from "./database";
import { assertDate, NotFoundError } from "./errors";
import { fillsGoals } from "./ledgers";

/**
 * Turns a ledger's switches on or off. Always change them here:
 *
 * - Turning Cycles off makes the current cycle the last one: it becomes the ledger's period.
 *   Turning Cycles on repeats from the period's range (`firstCycleFromPeriod`), and adds the
 *   cycles up to today. Throws a RangeError if the period hasn't started yet.
 * - On the Personal ledger it also records since when goals aren't being filled, so savings
 *   counted before stay and cycles that finish meanwhile never count.
 */
export function setLedgerSwitches(
  ledgerId: string,
  switches: Partial<LedgerSwitches>,
  today: CalendarDate,
): void {
  write(["ledgers", "cycles"], (tx) =>
    applySwitches(tx, ledgerId, switches, today),
  );
}

/** `setLedgerSwitches` inside a transaction. */
export function applySwitches(
  tx: Executor,
  ledgerId: string,
  switches: Partial<LedgerSwitches>,
  today: CalendarDate,
): void {
  assertDate(today);
  const ledger = getLedger(tx, ledgerId);
  if (!ledger || ledger.deletedAt) throw new NotFoundError("Ledger", ledgerId);
  const next = { ...ledger, ...switches };

  if (ledger.usesCycles && !next.usesCycles) {
    // The app may not have been opened since the last cycle ended.
    insertMissingCycles(tx, ledger, today);
    removeCyclesAfter(tx, ledgerId, today);
  } else if (!ledger.usesCycles && next.usesCycles) {
    Object.assign(next, startCycles(tx, ledger, today));
    insertMissingCycles(tx, next, today);
  }

  updateLedger(tx, ledgerId, {
    ...switches,
    cycleStartDay: next.cycleStartDay,
    goalPauses: ledger.isPersonal
      ? updateGoalPauses(next.goalPauses, fillsGoals(next), today)
      : ledger.goalPauses,
  });
}

/**
 * Makes the ledger's period its first cycle again. Returns what changes on the ledger. With no
 * period yet there's nothing to continue: the first cycle is the user's pick.
 */
function startCycles(
  tx: Executor,
  ledger: Ledger,
  today: CalendarDate,
): Partial<Pick<Ledger, "cycleStartDay" | "goalPauses">> {
  const period = getLatestPeriod(tx, ledger.id);
  if (!period) return {};
  const { cycle, monthDay } = firstCycleFromPeriod(
    period,
    today,
    ledger.cycleStartDay,
  );
  if (cycle.endDate !== period.endDate) {
    updateCycle(tx, period.id, { endDate: cycle.endDate });
  }
  return {
    cycleStartDay: monthDay,
    goalPauses: pauseFromPeriodEnd(ledger.goalPauses, cycle.endDate),
  };
}
