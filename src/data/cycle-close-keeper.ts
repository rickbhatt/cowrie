import { useEffect, useEffectEvent } from "react";

import { reportError } from "@/lib/sentry";
import type { ClosedCycleGoal, CycleCloseSummary } from "@/types";

import { takeCycleClose, usePendingCycleClose } from "./cycle-close";
import { useToday } from "./today";

/**
 * Tells about a cycle that just finished, once: whenever the latest finished cycle changes
 * (its end passing at midnight, the app opening on a later day, or the cycle being ended
 * early) it marks that cycle handled and hands what it saved toward goals to `onClosed`
 * (which notifies). Mounted once, by DatabaseGate. Nothing is handed over when there's
 * nothing to tell or the notification is off (see `takeCycleClose`).
 */
export function useCycleCloseKeeper(
  onClosed: (summary: CycleCloseSummary<ClosedCycleGoal>) => void,
): void {
  const today = useToday();
  const pending = usePendingCycleClose(today);
  const takeAndTell = useEffectEvent(() => {
    let summary: CycleCloseSummary<ClosedCycleGoal> | null;
    try {
      summary = takeCycleClose(today);
    } catch (error) {
      // Not marked, so it's tried again on the next change; don't tell meanwhile.
      reportError("Couldn't check the cycle that closed", error);
      return;
    }
    if (summary) onClosed(summary);
  });

  useEffect(() => {
    if (pending !== null) takeAndTell();
  }, [pending]);
}
