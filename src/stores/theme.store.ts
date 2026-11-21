import { create } from "zustand";

import type { ThemePreference } from "@/data";

export type { ThemePreference };

type ThemeStore = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

/**
 * The theme override `ThemeProvider` applies (UI state). The saved choice lives in the
 * `settings` table (`setThemePreference`); `DatabaseGate` copies it here on launch and
 * whenever it changes, so screens write through the data layer, not this store.
 */
export const useThemeStore = create<ThemeStore>((set) => ({
  preference: "system",
  setPreference: (preference) => set({ preference }),
}));
