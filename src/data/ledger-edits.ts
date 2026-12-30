import { newId } from "@/db/id";
import { SETTING_KEYS } from "@/db/models/settings.models";
import * as cycleMutations from "@/db/mutations/cycles.mutations";
import * as mutations from "@/db/mutations/ledgers.mutations";
import { setSetting } from "@/db/mutations/settings.mutations";
import { getLedger, listMemberLedgers } from "@/db/queries/ledgers.queries";
import { insertDefaultCategories } from "@/db/seed";
import {
  changePeriodEnd,
  MIN_CYCLE_START_DAY,
  planFirstCycle,
} from "@/domain/cycles";
import { LEDGER_ICON_KEYS } from "@/domain/entries";
import { isCategoryColor } from "@/theme/categories";
import type {
  CalendarDate,
  Executor,
  Ledger,
  LedgerEdits,
  LedgerInput,
  LedgerLook,
  Period,
} from "@/types";

import { insertMissingCycles, movePeriodEnd } from "./cycles";
import { write } from "./database";
import { assertBudget, assertDate, NotFoundError } from "./errors";
import { applySwitches } from "./ledger-switches";
import { readPersonalLedger } from "./ledgers";
import { getSession } from "./session";

/** Checks the fields that are there; returns them with the name trimmed. */
function cleanLook(look: Partial<LedgerLook>): Partial<LedgerLook> {
  const clean = { ...look };
  if (clean.name !== undefined) {
    clean.name = clean.name.trim();
    if (!clean.name) throw new RangeError("A ledger needs a name");
  }
  if (clean.icon !== undefined && !LEDGER_ICON_KEYS.includes(clean.icon)) {
    throw new RangeError(`Unknown ledger icon ${clean.icon}`);
  }
  if (clean.color !== undefined && !isCategoryColor(clean.color)) {
    throw new RangeError(`Unknown ledger colour ${clean.color}`);
  }
  return clean;
}

/** A live ledger the local user owns: only its owner changes or deletes it. */
function ownedLedger(tx: Executor, id: string): Ledger {
  const ledger = getLedger(tx, id);
  if (!ledger || ledger.deletedAt) throw new NotFoundError("Ledger", id);
  if (ledger.ownerId !== getSession(tx).userId) {
    throw new Error("Only a ledger's owner can change it");
  }
  return ledger;
}

/** A new ledger's first row in `cycles`, and the month day its cycles repeat from. */
function firstPeriod(
  { usesCycles, startDate, endDate }: LedgerInput,
  today: CalendarDate,
): { period: Period; monthDay: number } {
  if (!usesCycles) {
    return {
      period: changePeriodEnd({ startDate, endDate: null }, endDate),
      monthDay: MIN_CYCLE_START_DAY,
    };
  }
  if (endDate === null) throw new RangeError("A cycle needs an end date");
  const { cycle, monthDay } = planFirstCycle(
    { startDate, endDate },
    today,
    MIN_CYCLE_START_DAY,
  );
  return { period: cycle, monthDay };
}

/**
 * Creates a ledger owned by the local user, with its first cycle or period and the default
 * categories. It doesn't become the active one. Throws a RangeError for a blank name, an end
 * before the start, or (Cycles on) a first cycle without today. Returns its id.
 */
export function createLedger(input: LedgerInput, today: CalendarDate): string {
  assertDate(today);
  assertDate(input.startDate);
  if (input.endDate !== null) assertDate(input.endDate);
  assertBudget(input.budgetPaise);
  const { name, icon, color, usesCycles, tracksIncome, tracksBudget } = input;
  const look = { icon, color, name, ...cleanLook({ name, icon, color }) };
  const { period, monthDay } = firstPeriod(input, today);

  const id = newId();
  write(["ledgers", "cycles", "categories"], (tx) => {
    const { userId } = getSession(tx);
    mutations.insertLedger(tx, {
      id,
      ownerId: userId,
      ...look,
      usesCycles,
      tracksIncome,
      tracksBudget,
      cycleStartDay: monthDay,
    });
    mutations.insertLedgerMember(tx, { ledgerId: id, userId, role: "owner" });
    insertDefaultCategories(tx, id);
    cycleMutations.insertCycles(tx, [
      { id: newId(), ledgerId: id, ...period, budgetPaise: input.budgetPaise },
    ]);
  });
  return id;
}

/**
 * Saves Edit ledger in one go: the look, the switches (`setLedgerSwitches` has their rules)
 * and, for a ledger with Cycles off after the change, its period's end and budget. Nothing is
 * saved if any part is refused.
 */
export function updateLedger(
  id: string,
  { period, usesCycles, tracksIncome, tracksBudget, ...look }: LedgerEdits,
  today: CalendarDate,
): void {
  assertDate(today);
  if (period) assertBudget(period.budgetPaise);
  const changes = cleanLook(look);
  write(["ledgers", "cycles"], (tx) => {
    const ledger = ownedLedger(tx, id);
    if (Object.keys(changes).length > 0) {
      mutations.updateLedger(tx, id, changes);
    }
    applySwitches(
      tx,
      id,
      {
        usesCycles: usesCycles ?? ledger.usesCycles,
        tracksIncome: tracksIncome ?? ledger.tracksIncome,
        tracksBudget: tracksBudget ?? ledger.tracksBudget,
      },
      today,
    );
    if (period) {
      const periodId = movePeriodEnd(tx, id, period.endDate);
      cycleMutations.updateCycle(tx, periodId, {
        budgetPaise: period.budgetPaise,
      });
    }
  });
}

/**
 * Switches the app to another ledger the user is in: the tabs show it, new entries go to it,
 * and the app reopens on it. Adds the cycles it's missing up to today. Throws a NotFoundError
 * for a ledger that's gone or that the user isn't a member of.
 */
export function setActiveLedger(id: string, today: CalendarDate): void {
  assertDate(today);
  write(["settings", "cycles"], (tx) => {
    const { userId } = getSession(tx);
    const ledger = listMemberLedgers(tx, userId).find((l) => l.id === id);
    if (!ledger) throw new NotFoundError("Ledger", id);
    setSetting(tx, SETTING_KEYS.activeLedgerId, id);
    insertMissingCycles(tx, ledger, today);
  });
}

/**
 * Soft-deletes a ledger, and with it everything reached through it (cycles, categories,
 * entries). Deleting the active one switches to Personal, which itself can't be deleted.
 */
export function deleteLedger(id: string): void {
  write(["ledgers", "settings"], (tx) => {
    const ledger = ownedLedger(tx, id);
    if (ledger.isPersonal) {
      throw new Error("The Personal ledger can't be deleted");
    }
    mutations.softDeleteLedger(tx, id);
    if (getSession(tx).ledgerId === id) {
      setSetting(tx, SETTING_KEYS.activeLedgerId, readPersonalLedger(tx).id);
    }
  });
}
