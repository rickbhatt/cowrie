import * as incomeQueries from "@/db/queries/incomes.queries";
import type { CalendarDate, CycleIncomes, Executor } from "@/types";

import { resolveCycle } from "./cycle-overview";
import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

function readCycleIncomes(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleIncomes | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, cycleId, today);
  if (!cycle) return undefined;
  // The query lists newest first; the Income list reads in the order the money came in.
  const incomes = incomeQueries
    .listIncomes(db, ledgerId, {
      from: cycle.startDate,
      to: cycle.endDate ?? undefined,
    })
    .reverse();
  const totalPaise = incomes.reduce((sum, i) => sum + i.amountPaise, 0);
  return { cycle, incomes, totalPaise };
}

/**
 * One cycle's incomes, for the Income list. Pass a cycle id (the cycle picked in the cycle
 * picker), or nothing for the current cycle; an id that no longer exists also falls back to
 * the current cycle.
 */
export function getCycleIncomes(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleIncomes | undefined {
  return readCycleIncomes(getDatabase(), cycleId, today);
}

/** `getCycleIncomes`, live. */
export function useCycleIncomes(
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleIncomes | undefined {
  return useLiveQuery(
    ["ledgers", "cycles", "incomes", "settings"],
    (db) => readCycleIncomes(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
