import { create } from "zustand";

/** "system" follows the OS setting; "light"/"dark" override it for the app. */
export type ThemePreference = "system" | "light" | "dark";

type ThemeStore = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

/**
 * Theme override (UI state). `ThemeProvider` applies it. Not persisted yet: Settings (T18)
 * stores it in the `settings` table and hydrates this store on launch.
 */
export const useThemeStore = create<ThemeStore>((set) => ({
  preference: "system",
  setPreference: (preference) => set({ preference }),
}));
