import { newId } from "@/db/id";
import { cycles as cyclesTable, type Cycle } from "@/db/models/cycles.models";
import * as mutations from "@/db/mutations/cycles.mutations";
import { updateLedger } from "@/db/mutations/ledgers.mutations";
import { softDelete } from "@/db/mutations/soft-delete";
import * as queries from "@/db/queries/cycles.queries";
import type { Executor } from "@/db/types";
import {
  changeCycleEnd as planEndChange,
  cycleRepeat,
  planFirstCycle,
  planMissingCycles,
  type CycleEndChange,
  type CycleRange,
  type CycleRepeat,
  type FirstCycle,
} from "@/domain/cycles";
import type { CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { getDatabase, write } from "./database";
import { assertBudget, assertDate, NotFoundError } from "./errors";
import { readActiveLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";
import { readDefaultBudget } from "./settings";

export type { Cycle, CycleEndChange, CycleRange, CycleRepeat, FirstCycle };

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
 * Creates cycle rows on demand so that today has one: every cycle the app wasn't opened
 * for. New cycles get the default budget. Called when the app opens and whenever the date
 * changes or the app comes back to the foreground. Does nothing before the first cycle is
 * picked (`startFirstCycle`). Returns how many cycles were added.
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

function hasCycles(db: Executor): boolean {
  return queries.listCycles(db, getSession(db).ledgerId).length > 0;
}

/**
 * Creates the first cycle from the range the user picked on first launch (it must contain
 * today) and keeps its day of the month on the ledger when it's a calendar month, so later
 * cycles repeat it. Gets the default budget. Throws a RangeError for a range without today,
 * or an Error once cycles exist (the first cycle is picked once).
 */
export function startFirstCycle(
  range: CycleRange,
  today: CalendarDate,
): FirstCycle {
  assertDate(range.startDate);
  assertDate(range.endDate);
  assertDate(today);
  return write(["cycles", "ledgers"], (tx) => {
    if (hasCycles(tx)) throw new Error("The first cycle already exists");
    const ledger = readActiveLedger(tx);
    const first = planFirstCycle(range, today, ledger.cycleStartDay);
    mutations.insertCycles(tx, [
      {
        id: newId(),
        ledgerId: ledger.id,
        ...first.cycle,
        budgetPaise: readDefaultBudget(tx),
      },
    ]);
    if (first.monthDay !== ledger.cycleStartDay) {
      updateLedger(tx, ledger.id, { cycleStartDay: first.monthDay });
    }
    return first;
  });
}

/** True until the first cycle is picked (a fresh install). */
export function needsFirstCycle(): boolean {
  return !hasCycles(getDatabase());
}

/** `needsFirstCycle`, live: the app shows the first-cycle screen while it's true. */
export function useNeedsFirstCycle(): boolean {
  return useLiveQuery(["cycles", "settings"], (db) => !hasCycles(db), []);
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
 * Moves the current cycle's end (the only way cycles change; finished cycles never do). The
 * next cycle repeats the new range, or, when the cycle now ends yesterday, starts today with
 * the range from before (see `changeCycleEnd` in the cycle engine); in that case it's
 * created now with the default budget. Cycles after the current one shouldn't exist, but if
 * the device clock went back they're removed. Throws a RangeError for an end before
 * yesterday or before the cycle's start. Returns what changed.
 */
export function changeCycleEnd(
  newEnd: CalendarDate,
  today: CalendarDate,
): CycleEndChange {
  assertDate(newEnd);
  assertDate(today);
  return write(["cycles", "ledgers"], (tx) => {
    const ledger = readActiveLedger(tx);
    const current = currentCycleIn(tx, today);
    const change = planEndChange(current, today, newEnd, ledger.cycleStartDay);
    if (newEnd === current.endDate) return change;

    for (const later of queries.listCycles(tx, ledger.id)) {
      if (later.startDate > current.startDate) {
        softDelete(tx, cyclesTable, later.id);
      }
    }
    mutations.updateCycle(tx, current.id, { endDate: newEnd });
    if (change.monthDay !== ledger.cycleStartDay) {
      updateLedger(tx, ledger.id, { cycleStartDay: change.monthDay });
    }
    if (change.endedEarly) {
      mutations.insertCycles(tx, [
        {
          id: newId(),
          ledgerId: ledger.id,
          ...change.next,
          budgetPaise: readDefaultBudget(tx),
        },
      ]);
    }
    return change;
  });
}

function readCycleRepeat(
  db: Executor,
  today: CalendarDate,
): CycleRepeat | undefined {
  const ledger = readActiveLedger(db);
  const current = queries.getCycleForDate(db, ledger.id, today);
  return current ? cycleRepeat(current, ledger.cycleStartDay) : undefined;
}

/** How the cycle after today's one will repeat it ("Repeats monthly / every 45 days"). */
export function getCycleRepeat(today: CalendarDate): CycleRepeat | undefined {
  return readCycleRepeat(getDatabase(), today);
}

/** `getCycleRepeat`, live. Undefined only for a moment on a new day. */
export function useCycleRepeat(today: CalendarDate): CycleRepeat | undefined {
  return useLiveQuery(
    ["cycles", "ledgers"],
    (db) => readCycleRepeat(db, today),
    [today],
  );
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
