import { SETTING_KEYS } from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/settings.mutations";
import * as cycleQueries from "@/db/queries/cycles.queries";
import { countUserExpenses, sumExpenses } from "@/db/queries/expenses.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { getUser } from "@/db/queries/users.queries";
import { isCalendarDate, toCalendarDate } from "@/domain/dates";
import type { CalendarDate, Executor, ReviewPromptState } from "@/types";

import { getDatabase, write } from "./database";
import { assertDate } from "./errors";
import { readPersonalLedger } from "./ledgers";
import { getSession } from "./session";

/*
 * The Google Play rating prompt's stored state: when the user was last asked and how many
 * times, and the last finished cycle it looked at. The rule itself is
 * `shouldAskForReview` (domain/review-prompt).
 */

export function readReviewPromptState(db: Executor): ReviewPromptState {
  const { userId } = getSession(db);
  const user = getUser(db, userId);
  if (!user) throw new Error(`The local user ${userId} is missing`);
  const last = getSetting(db, SETTING_KEYS.reviewPromptLastAt);
  const count = Number(getSetting(db, SETTING_KEYS.reviewPromptCount) ?? 0);
  return {
    firstLaunch: toCalendarDate(user.createdAt),
    expenseCount: countUserExpenses(db, userId),
    lastAskedOn: last !== undefined && isCalendarDate(last) ? last : null,
    askCount: Number.isSafeInteger(count) && count > 0 ? count : 0,
  };
}

export function getReviewPromptState(): ReviewPromptState {
  return readReviewPromptState(getDatabase());
}

/**
 * Records an ask on `today`. Call it before asking Play, so a crash or Play's quota can't
 * turn into repeat asks.
 */
export function recordReviewPromptAsked(today: CalendarDate): void {
  assertDate(today);
  write(["settings"], (tx) => {
    const { askCount } = readReviewPromptState(tx);
    mutations.setSetting(tx, SETTING_KEYS.reviewPromptLastAt, today);
    mutations.setSetting(
      tx,
      SETTING_KEYS.reviewPromptCount,
      String(askCount + 1),
    );
  });
}

/**
 * Whether Home opening now is the first time since a Personal cycle finished with money
 * saved. Marks the latest finished cycle as looked at either way, so it's a moment once. The
 * first check ever only records it: cycles that finished before then are old news.
 */
export function takeSavedCycleMoment(today: CalendarDate): boolean {
  assertDate(today);
  return write(["settings"], (tx) => {
    const ledgerId = readPersonalLedger(tx).id;
    const seen = getSetting(tx, SETTING_KEYS.reviewPromptCycleEnd);
    // Newest first.
    const cycle = cycleQueries
      .listCycles(tx, ledgerId)
      .find((c) => c.endDate < today);
    const end = cycle?.endDate ?? "";
    if (seen !== undefined && end <= seen) return false;
    mutations.setSetting(tx, SETTING_KEYS.reviewPromptCycleEnd, end);
    if (seen === undefined || !cycle) return false;
    const range = { from: cycle.startDate, to: cycle.endDate };
    return sumIncomes(tx, ledgerId, range) > sumExpenses(tx, ledgerId, range);
  });
}

/** Dev only: forgets every ask (and the cycle looked at), as on a fresh install. */
export function resetReviewPrompt(): void {
  write(["settings"], (tx) => {
    mutations.deleteSetting(tx, SETTING_KEYS.reviewPromptLastAt);
    mutations.deleteSetting(tx, SETTING_KEYS.reviewPromptCount);
    mutations.deleteSetting(tx, SETTING_KEYS.reviewPromptCycleEnd);
  });
}
