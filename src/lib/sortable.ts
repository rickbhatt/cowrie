/*
 * Slot maps for drag-to-reorder lists (Manage categories, Goals): each row's id → its slot
 * (0 at the top). Worklets, so the dragged row can move the others on the UI thread.
 */

import type { SortSlots } from "@/types";

/** The slots for `ids` in their order. */
export function slotsOf(ids: readonly string[]): SortSlots {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

/** Moves `id` to slot `to`, shifting the rows between up or down by one. */
export function moveSlot(slots: SortSlots, id: string, to: number): SortSlots {
  "worklet";
  const from = slots[id];
  const next: SortSlots = {};
  for (const key of Object.keys(slots)) {
    const slot = slots[key];
    if (key === id) next[key] = to;
    else if (from < to && slot > from && slot <= to) next[key] = slot - 1;
    else if (from > to && slot < from && slot >= to) next[key] = slot + 1;
    else next[key] = slot;
  }
  return next;
}

/** The ids top to bottom. */
export function orderOfSlots(slots: SortSlots): string[] {
  "worklet";
  return Object.keys(slots).sort((a, b) => slots[a] - slots[b]);
}
