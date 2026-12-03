import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { triggerHaptic } from "@/lib/haptics";
import { useGoalFocusStore } from "@/stores/goal-focus.store";
import type { GoalCelebration, GoalView } from "@/types";

/** The goal reached its target for the first time between two reads. */
export function justReached(
  before: GoalView | undefined,
  now: GoalView | undefined,
) {
  return Boolean(
    before &&
    now &&
    before.goal.id === now.goal.id &&
    !before.progress.reached &&
    !before.goal.targetReachedAt &&
    now.progress.reached &&
    !now.achievedOn,
  );
}

/** How long a sheet takes to slide away once it starts closing. */
const SHEET_GONE_MS = 300;

/**
 * While this screen is in front, marks its goal as the one on screen (the goal-reached
 * keeper then skips its notification) and runs the celebration when the goal reaches its
 * target for the first time while the screen is open. It waits while `covered` (a sheet is
 * up, e.g. Add money) and until the sheet has slid away, holding the bar at its old value,
 * so the user sees it: then the success haptic, and the card plays the motion.
 */
export function useReachedCelebration(
  view: GoalView | undefined,
  covered: boolean,
): GoalCelebration {
  const goalId = view?.goal.id ?? null;
  const setFocused = useGoalFocusStore((s) => s.setGoalId);
  useFocusEffect(
    useCallback(() => {
      setFocused(goalId);
      return () => setFocused(null);
    }, [goalId, setFocused]),
  );

  const [previous, setPrevious] = useState(view);
  const [celebration, setCelebration] = useState<GoalCelebration>({
    phase: "idle",
    heldRatio: 0,
  });
  if (view !== previous) {
    setPrevious(view);
    if (justReached(previous, view)) {
      setCelebration({
        phase: "waiting",
        heldRatio: previous?.progress.ratio ?? 0,
      });
    }
  }

  const { phase } = celebration;
  useEffect(() => {
    if (phase !== "waiting" || covered) return;
    const timer = setTimeout(
      () => setCelebration((c) => ({ ...c, phase: "playing" })),
      SHEET_GONE_MS,
    );
    return () => clearTimeout(timer);
  }, [phase, covered]);
  useEffect(() => {
    if (phase === "playing") triggerHaptic("success");
  }, [phase]);
  return celebration;
}
