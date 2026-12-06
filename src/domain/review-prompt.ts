import type { CalendarDate, ReviewPromptState } from "@/types";

import { daysBetween } from "./dates";

/*
 * When to ask for a Google Play rating (Play's own in-app review sheet). Only settled users
 * are asked, never often. Whether the moment is a good one (a cycle closed with savings, a
 * goal reached) and whether the screen is free are the caller's to check.
 */

/** Days since the first launch before the first ask. */
export const REVIEW_MIN_DAYS_SINCE_FIRST_LAUNCH = 10;
/** Expenses recorded (not deleted) before the first ask. */
export const REVIEW_MIN_EXPENSES = 20;
/** Days between two asks. */
export const REVIEW_MIN_DAYS_BETWEEN_ASKS = 30;
/** Asks in all, ever. */
export const REVIEW_MAX_ASKS = 3;

/** Whether the user is settled enough, and wasn't asked too recently or too often. */
export function shouldAskForReview(
  state: ReviewPromptState,
  today: CalendarDate,
): boolean {
  if (
    daysBetween(state.firstLaunch, today) < REVIEW_MIN_DAYS_SINCE_FIRST_LAUNCH
  ) {
    return false;
  }
  if (state.expenseCount < REVIEW_MIN_EXPENSES) return false;
  if (state.askCount >= REVIEW_MAX_ASKS) return false;
  if (
    state.lastAskedOn !== null &&
    daysBetween(state.lastAskedOn, today) < REVIEW_MIN_DAYS_BETWEEN_ASKS
  ) {
    return false;
  }
  return true;
}
