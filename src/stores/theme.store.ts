import { create } from "zustand";

import type { ThemePreference } from "@/types";

type ThemeStore = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

/**
 * The theme override `ThemeProvider` applies (UI state). The saved choice lives in the
 * `settings` table (`setThemePreference`); `DatabaseGate` copies it here on launch and
 * whenever it changes, so screens write through the data layer, not this store.
 *
 * Starts on light, not "system": until the database is read the saved choice and the
 * `dark_mode` flag are unknown, and following a dark system there would flash dark.
 */
export const useThemeStore = create<ThemeStore>((set) => ({
  preference: "light",
  setPreference: (preference) => set({ preference }),
}));
