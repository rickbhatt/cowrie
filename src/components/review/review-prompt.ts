import { useIsFocused } from "expo-router";
import { useEffect } from "react";

import { ANNOUNCEMENTS } from "@/components/announcements/content";
import { dueAnnouncements } from "@/components/announcements/due";
import {
  getReviewPromptState,
  getSeenAnnouncements,
  recordReviewPromptAsked,
  takeSavedCycleMoment,
  useToday,
} from "@/data";
import { toCalendarDate } from "@/domain/dates";
import { shouldAskForReview } from "@/domain/review-prompt";
import { screenIsFree } from "@/lib/screen-free";
import { reportError } from "@/lib/sentry";
import { requestStoreReview, STORE_REVIEW_ENABLED } from "@/lib/store-review";
import { useLaunchSheetsStore } from "@/stores/launch-sheets.store";
import type { CalendarDate, ReviewMoment } from "@/types";

/*
 * The Google Play rating prompt. It asks at a good moment only (Home opening for the first
 * time after a cycle closed with money saved, or a goal just reached), only settled users
 * (`shouldAskForReview`), and only when nothing else is on screen. Play's own sheet asks: we
 * never ask whether the user likes the app first (Play's rules forbid it), and we never learn
 * whether they rated.
 */

/** How often to check whether the screen is free; the first check waits this long too. */
const CHECK_MS = 1500;
/** After Mark as achieved: let the confetti and the snackbar play first. */
const AFTER_GOAL_MS = 2500;
/** How many times to look for a free screen after a goal, before letting the moment go. */
const GOAL_CHECKS = 8;

/**
 * Another sheet the app brings up by itself is due (feature announcements) or already came
 * up this launch (announcements, Play's update sheet): no rating prompt on top of it.
 */
function otherSheetThisLaunch(): boolean {
  const { announcementShown, updateOffered } = useLaunchSheetsStore.getState();
  return (
    announcementShown ||
    updateOffered ||
    dueAnnouncements(ANNOUNCEMENTS, getSeenAnnouncements()).length > 0
  );
}

/**
 * Asks for Play's review sheet when `moment` is a good one, the user is settled and the
 * screen is free. The ask is saved before Play is asked. Returns whether it asked.
 *
 * A launch that showed another sheet leaves a closed cycle's moment for the next launch; a
 * free launch takes it (once) whether or not it asks.
 */
export function askForReviewIfDue(
  moment: ReviewMoment,
  today: CalendarDate,
): boolean {
  if (!STORE_REVIEW_ENABLED) return false;
  if (!screenIsFree() || otherSheetThisLaunch()) return false;
  try {
    if (moment === "cycle-saved" && !takeSavedCycleMoment(today)) return false;
    if (!shouldAskForReview(getReviewPromptState(), today)) return false;
    recordReviewPromptAsked(today);
  } catch (error) {
    reportError("Couldn't check the rating prompt", error, "warning");
    return false;
  }
  void requestStoreReview();
  return true;
}

/**
 * Mounted on Home: each time Home comes into view, once nothing else is on screen, asks for a
 * rating if a cycle has closed with money saved since Home last looked.
 */
export function useReviewPrompt(): void {
  const focused = useIsFocused();
  const today = useToday();
  useEffect(() => {
    if (!focused || !STORE_REVIEW_ENABLED) return;
    const timer = setInterval(() => {
      if (!screenIsFree()) return;
      clearInterval(timer);
      askForReviewIfDue("cycle-saved", today);
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [focused, today]);
}

/**
 * Call once a goal has been marked achieved: after the celebration, once the screen is free,
 * asks for a rating if the user is settled. Gives up if the screen stays busy.
 */
export function askForReviewAfterGoal(): void {
  if (!STORE_REVIEW_ENABLED) return;
  let checks = 0;
  const check = () => {
    if (screenIsFree()) {
      askForReviewIfDue("goal-reached", toCalendarDate());
      return;
    }
    checks += 1;
    if (checks < GOAL_CHECKS) setTimeout(check, CHECK_MS);
  };
  setTimeout(check, AFTER_GOAL_MS);
}
