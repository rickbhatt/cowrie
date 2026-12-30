import * as cycleQueries from "@/db/queries/cycles.queries";
import { sumExpenses } from "@/db/queries/expenses.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import {
  cycleStatus,
  historySpending,
  historyTotals,
} from "@/domain/analytics";
import type {
  CalendarDate,
  Cycle,
  CycleHistory,
  CycleListItem,
  CycleRow,
  Executor,
} from "@/types";

import { getDatabase } from "./database";
import { assertDate } from "./errors";
import { readActiveLedger } from "./ledgers";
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
  return started
    .slice(0, limit)
    .map((cycle) => listItem(db, ledgerId, cycle, today));
}

function listItem(
  db: Executor,
  ledgerId: string,
  cycle: Cycle,
  today: CalendarDate,
): CycleListItem {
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
}

/** A period as a closed range for a report: one with no end date runs up to today. */
export function asOfToday(period: CycleRow, today: CalendarDate): Cycle {
  const latest = today < period.startDate ? period.startDate : today;
  return { ...period, endDate: period.endDate ?? latest };
}

function readExportCycles(db: Executor, today: CalendarDate): CycleListItem[] {
  const { id, usesCycles } = readActiveLedger(db);
  if (usesCycles) return readCycleList(db, today, undefined, id);
  const period = cycleQueries.getLatestPeriod(db, id);
  if (!period || period.startDate > today) return [];
  return [listItem(db, id, asOfToday(period, today), today)];
}

/**
 * What Export can make a PDF of, live: every cycle that has started, newest first, or with
 * Cycles off the ledger's period (up to today when it has no end date).
 */
export function useExportCycles(today: CalendarDate): CycleListItem[] {
  return useLiveQuery(
    ["ledgers", "cycles", "expenses", "incomes", "settings"],
    (db) => readExportCycles(db, today),
    [today],
  );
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
  return {
    cycles,
    totals: historyTotals(cycles),
    spending: historySpending(cycles),
  };
}

/** Every cycle that has started, newest first, with the totals over them. */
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
