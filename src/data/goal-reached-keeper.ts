import { useEffect, useEffectEvent } from "react";

import { reportError } from "@/lib/sentry";
import type { GoalView } from "@/types";

import { markGoalsTargetReached, useNewlyReachedGoals } from "./goals";
import { useToday } from "./today";

/**
 * Tells about goals that reach their target, once per goal: whenever goal data changes (and
 * when the app opens) it marks the active goals that reached their target and haven't been
 * told yet, then hands them to `onReached` (which notifies). Mounted once, by DatabaseGate.
 * A goal that dips under its target and reaches it again isn't told twice.
 */
export function useGoalReachedKeeper(
  onReached: (views: GoalView[]) => void,
): void {
  const today = useToday();
  const reached = useNewlyReachedGoals(today);
  const key = reached.map((view) => view.goal.id).join(",");
  const markAndTell = useEffectEvent(() => {
    try {
      markGoalsTargetReached(reached.map((view) => view.goal.id));
    } catch (error) {
      // Not marked, so it's tried again on the next change; don't tell meanwhile.
      reportError("Couldn't mark goals as reached", error);
      return;
    }
    onReached(reached);
  });

  useEffect(() => {
    if (key) markAndTell();
  }, [key]);
}
