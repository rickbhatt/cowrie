import * as cycleQueries from "@/db/queries/cycles.queries";
import { sumExpenses } from "@/db/queries/expenses.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import { cycleStatus, historyTotals } from "@/domain/analytics";
import type {
  CalendarDate,
  CycleHistory,
  CycleListItem,
  Executor,
} from "@/types";

import { getDatabase } from "./database";
import { assertDate } from "./errors";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/**
 * Cycles that have started, newest first, with their totals (for other data modules). Of
 * the active ledger unless `ledgerId` names another (goals read the Personal ledger's).
 */
export function readCycleList(
  db: Executor,
  today: CalendarDate,
  limit: number | undefined,
  ledgerId: string = getSession(db).ledgerId,
): CycleListItem[] {
  // Cycles after today only exist if the device clock went back; they aren't listed.
  const started = cycleQueries
    .listCycles(db, ledgerId)
    .filter((cycle) => cycle.startDate <= today);
  return started.slice(0, limit).map((cycle) => {
    const range = { from: cycle.startDate, to: cycle.endDate };
    const incomePaise = sumIncomes(db, ledgerId, range);
    const spentPaise = sumExpenses(db, ledgerId, range);
    const status = cycleStatus(cycle, today);
    return {
      cycle,
      status,
      isCurrent: status === "running",
      incomePaise,
      spentPaise,
      spentOfIncome: incomePaise > 0 ? spentPaise / incomePaise : null,
    };
  });
}

/** Cycles that have started, newest first, with their income and spending. */
export function getCycleList(
  today: CalendarDate,
  limit?: number,
): CycleListItem[] {
  assertDate(today);
  return readCycleList(getDatabase(), today, limit);
}

/** `getCycleList`, live. */
export function useCycleList(
  today: CalendarDate,
  limit?: number,
): CycleListItem[] {
  return useLiveQuery(
    ["cycles", "expenses", "incomes", "settings"],
    (db) => readCycleList(db, today, limit),
    [today, limit],
  );
}

function readCycleHistory(db: Executor, today: CalendarDate): CycleHistory {
  const cycles = readCycleList(db, today, undefined);
  return { cycles, totals: historyTotals(cycles) };
}

/** Every cycle that has started, newest first, with the savings totals over them. */
export function getCycleHistory(today: CalendarDate): CycleHistory {
  assertDate(today);
  return readCycleHistory(getDatabase(), today);
}

/** `getCycleHistory`, live. */
export function useCycleHistory(today: CalendarDate): CycleHistory {
  return useLiveQuery(
    ["cycles", "expenses", "incomes", "settings"],
    (db) => readCycleHistory(db, today),
    [today],
  );
}
