import { newId } from "@/db/id";
import { cycles as cyclesTable, type Cycle } from "@/db/models/cycles.models";
import * as mutations from "@/db/mutations/cycles.mutations";
import { updateLedger } from "@/db/mutations/ledgers.mutations";
import { softDelete } from "@/db/mutations/soft-delete";
import * as queries from "@/db/queries/cycles.queries";
import { hasIncome } from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import {
  changeCycleStartDay as planStartDayChange,
  isCycleStartDay,
  planMissingCycles,
  startCycleToday as planStartToday,
  type StartCycleToday,
} from "@/domain/cycles";
import { addDays, type CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { getDatabase, write } from "./database";
import { assertBudget, assertDate, NotFoundError } from "./errors";
import { readActiveLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";
import { readDefaultBudget } from "./settings";

export type { Cycle, StartCycleToday };

/** Inserts the cycles needed to cover `today`. Returns how many were added. */
function insertMissingCycles(tx: Executor, today: CalendarDate): number {
  const ledger = readActiveLedger(tx);
  const planned = planMissingCycles(
    queries.listCycles(tx, ledger.id),
    ledger.cycleStartDay,
    today,
    readDefaultBudget(tx),
  );
  mutations.insertCycles(
    tx,
    planned.map((cycle) => ({ id: newId(), ledgerId: ledger.id, ...cycle })),
  );
  return planned.length;
}

function currentCycleIn(tx: Executor, today: CalendarDate): Cycle {
  insertMissingCycles(tx, today);
  const cycle = queries.getCycleForDate(tx, getSession(tx).ledgerId, today);
  if (!cycle) throw new Error(`No cycle contains ${today}`);
  return cycle;
}

/**
 * Creates cycle rows on demand so that today has one: the first cycle on first launch,
 * then every cycle the app wasn't opened for. New cycles get the default budget. Called
 * when the app opens and whenever the date changes or the app comes back to the
 * foreground. Returns how many cycles were added.
 */
export function ensureCycles(today: CalendarDate): number {
  assertDate(today);
  const db = getDatabase();
  const ledger = readActiveLedger(db);
  const missing = planMissingCycles(
    queries.listCycles(db, ledger.id),
    ledger.cycleStartDay,
    today,
  );
  if (missing.length === 0) return 0;
  return write(["cycles"], (tx) => insertMissingCycles(tx, today));
}

/** All cycles, newest first. */
export function listCycles(): Cycle[] {
  const db = getDatabase();
  return queries.listCycles(db, getSession(db).ledgerId);
}

export function getCycle(id: string): Cycle | undefined {
  return queries.getCycle(getDatabase(), id);
}

/** The cycle containing a date, if one exists (dates before the first cycle have none). */
export function getCycleForDate(date: CalendarDate): Cycle | undefined {
  const db = getDatabase();
  return queries.getCycleForDate(db, getSession(db).ledgerId, date);
}

/** Sets one cycle's budget; null removes it. */
export function setCycleBudget(
  cycleId: string,
  budgetPaise: Paise | null,
): void {
  assertBudget(budgetPaise);
  write(["cycles"], (tx) => {
    if (!mutations.updateCycle(tx, cycleId, { budgetPaise })) {
      throw new NotFoundError("Cycle", cycleId);
    }
  });
}

/**
 * "Start new cycle today". If the current cycle already has income before today (it came
 * early), the current cycle ends yesterday and a new one, with the default budget, starts
 * today. If not (it came late), the previous cycle extends to yesterday and the current
 * one starts today. Throws if the current cycle already starts today.
 */
export function startNewCycleToday(today: CalendarDate): StartCycleToday {
  assertDate(today);
  return write(["cycles"], (tx) => {
    const ledger = readActiveLedger(tx);
    const current = currentCycleIn(tx, today);
    const previous = queries.getCycleEndingOn(
      tx,
      ledger.id,
      addDays(current.startDate, -1),
    );
    const plan = planStartToday({
      current,
      previous,
      today,
      startDay: ledger.cycleStartDay,
      hasIncomeBeforeToday: hasIncome(tx, ledger.id, {
        from: current.startDate,
        to: addDays(today, -1),
      }),
    });

    if (plan.mode === "early") {
      mutations.updateCycle(tx, current.id, { endDate: plan.current.endDate });
      mutations.insertCycles(tx, [
        {
          id: newId(),
          ledgerId: ledger.id,
          ...plan.started,
          budgetPaise: readDefaultBudget(tx),
        },
      ]);
    } else {
      // Late mode only happens when there is a previous cycle.
      if (!previous) throw new Error("No previous cycle to extend");
      mutations.updateCycle(tx, previous.id, {
        endDate: plan.previous.endDate,
      });
      mutations.updateCycle(tx, current.id, {
        startDate: plan.current.startDate,
      });
    }
    return plan;
  });
}

/**
 * Changes the cycle start day. The running cycle's end moves so the next cycle starts on
 * the new day (no bridge cycle); finished cycles stay as they are. Cycles after the
 * current one shouldn't exist, but if the device clock went back they're removed, and
 * later cycles are created on demand from the new day.
 */
export function changeCycleStartDay(
  newStartDay: number,
  today: CalendarDate,
): void {
  if (!isCycleStartDay(newStartDay)) {
    throw new RangeError(`Cycle start day must be 1–31, got ${newStartDay}`);
  }
  assertDate(today);
  write(["cycles", "ledgers"], (tx) => {
    const ledger = readActiveLedger(tx);
    const current = currentCycleIn(tx, today);
    if (ledger.cycleStartDay === newStartDay) return;

    const change = planStartDayChange(current, today, newStartDay);
    for (const later of queries.listCycles(tx, ledger.id)) {
      if (later.startDate > current.startDate) {
        softDelete(tx, cyclesTable, later.id);
      }
    }
    mutations.updateCycle(tx, current.id, { endDate: change.current.endDate });
    updateLedger(tx, ledger.id, { cycleStartDay: newStartDay });
  });
}

/** All cycles, newest first, live (cycle picker, history). */
export function useCycles(): Cycle[] {
  return useLiveQuery(
    ["cycles", "settings"],
    (db) => queries.listCycles(db, getSession(db).ledgerId),
    [],
  );
}

export function useCycle(id: string | undefined): Cycle | undefined {
  return useLiveQuery(
    ["cycles"],
    (db) => (id ? queries.getCycle(db, id) : undefined),
    [id],
  );
}

/**
 * The cycle containing `today`, live. Pass `useToday()`. It's undefined only for a moment
 * on a new day, until `ensureCycles` adds the new cycle.
 */
export function useCurrentCycle(today: CalendarDate): Cycle | undefined {
  return useLiveQuery(
    ["cycles", "settings"],
    (db) => queries.getCycleForDate(db, getSession(db).ledgerId, today),
    [today],
  );
}
