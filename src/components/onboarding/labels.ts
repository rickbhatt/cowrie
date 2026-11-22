/*
 * Copy for the first-cycle screen, as pure functions so every state is unit-tested.
 */
import { cycleRepeatLabel } from "@/components/cycles/labels";
import type { FirstCycle } from "@/domain/cycles";
import { formatDateRange } from "@/domain/dates";

/** The preview card: "14 Nov – 13 Dec" and "Repeats monthly" / "Repeats every 45 days". */
export function firstCyclePreview(first: FirstCycle): {
  range: string;
  repeat: string;
} {
  return {
    range: formatDateRange(first.cycle.startDate, first.cycle.endDate),
    repeat: cycleRepeatLabel(first.repeat),
  };
}
