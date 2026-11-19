import { create } from "zustand";

type SelectedCycleStore = {
  /** The cycle shown across the app; null means the current cycle. */
  cycleId: string | null;
  select: (cycleId: string | null) => void;
};

/**
 * Which cycle Home, Expenses and Insights show (UI state). The cycle picker sets it; null
 * follows the current cycle, so a new cycle shows up on its own.
 */
export const useSelectedCycleStore = create<SelectedCycleStore>((set) => ({
  cycleId: null,
  select: (cycleId) => set({ cycleId }),
}));
