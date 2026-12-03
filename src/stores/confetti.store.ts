import { create } from "zustand";

import type { CategoryColor } from "@/types";

type ConfettiStore = {
  /** The burst playing, if any: its id and the hue it features. */
  burst: { id: number; hue: CategoryColor } | null;
  /** Starts a burst, replacing one that is playing. */
  celebrate: (hue: CategoryColor) => void;
  /** Ends the burst, if `id` is still the one playing. */
  clear: (id: number) => void;
};

let nextId = 1;

/** Confetti over the whole app (UI state). `ConfettiHost` plays it. */
export const useConfettiStore = create<ConfettiStore>((set, get) => ({
  burst: null,
  celebrate: (hue) => set({ burst: { id: nextId++, hue } }),
  clear: (id) => {
    if (get().burst?.id === id) set({ burst: null });
  },
}));

/** Drops confetti featuring `hue` (a goal's colour). Usable outside React. */
export function celebrateWithConfetti(hue: CategoryColor) {
  useConfettiStore.getState().celebrate(hue);
}
