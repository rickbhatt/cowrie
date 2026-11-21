import type { Cycle } from "@/db/models/cycles.models";
import type { Income } from "@/db/models/incomes.models";
import * as incomeQueries from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import type { CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { resolveCycle } from "./cycle-overview";
import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/** A cycle, its incomes oldest first, and their total. */
export type CycleIncomes = {
  cycle: Cycle;
  incomes: Income[];
  totalPaise: Paise;
};

function readCycleIncomes(
  db: Executor,
  cycleId: string | null | undefined,
  today: CalendarDate,
): CycleIncomes | undefined {
  const { ledgerId } = getSession(db);
  const cycle = resolveCycle(db, ledgerId, cycleId, today);
  if (!cycle) return undefined;
  // The query lists newest first; the Income list reads in the order the money came in.
  const incomes = incomeQueries
    .listIncomes(db, ledgerId, { from: cycle.startDate, to: cycle.endDate })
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
    ["cycles", "incomes", "settings"],
    (db) => readCycleIncomes(db, cycleId, today),
    [cycleId ?? null, today],
  );
}
