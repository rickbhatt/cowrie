import { useEffect } from "react";

import { reportError } from "@/lib/sentry";

import { ensureCycles } from "./cycles";
import { useToday } from "./today";

/**
 * Keeps cycle rows up to date while the app runs: whenever the date changes (midnight, or
 * the app coming back to the foreground on a later day) it adds the cycles that are due.
 * Mounted once, by DatabaseGate. Opening the app is covered by `ensureCycles` in the
 * gate's startup step, before any screen renders.
 */
export function useCycleKeeper(): void {
  const today = useToday();
  useEffect(() => {
    try {
      ensureCycles(today);
    } catch (error) {
      // A failure here shouldn't take the app down; the next foreground retries.
      reportError("Couldn't create the cycles due", error);
    }
  }, [today]);
}
