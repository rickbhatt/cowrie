import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { toCalendarDate } from "@/domain/dates";
import type { CalendarDate } from "@/types";

/** Milliseconds until just after the next local midnight. */
function msUntilTomorrow(now: Date): number {
  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );
  return midnight.getTime() - now.getTime() + 1000;
}

/**
 * Today's local date, kept fresh: it updates at midnight and when the app comes back to
 * the foreground (timers don't run in the background). Pass it to `useCurrentCycle` and
 * the other date-based hooks.
 */
export function useToday(): CalendarDate {
  const [today, setToday] = useState(() => toCalendarDate());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      setToday(toCalendarDate());
      clearTimeout(timer);
      timer = setTimeout(refresh, msUntilTomorrow(new Date()));
    };
    timer = setTimeout(refresh, msUntilTomorrow(new Date()));
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
}
