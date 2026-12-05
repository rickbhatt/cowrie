import { create } from "zustand";

import type { HelpScreenId } from "@/types";

type HelpStore = {
  open: boolean;
  /** The screen whose help shows; null shows the list of screens. */
  screen: HelpScreenId | null;
  /** Opened from Help & tips, so a screen's help has a Back to the list. */
  fromList: boolean;
  showList: () => void;
  showScreen: (screen: HelpScreenId) => void;
  /** A screen picked from the list. */
  pick: (screen: HelpScreenId) => void;
  back: () => void;
  hide: () => void;
};

/**
 * What the help sheet shows (UI state); `HelpSheet`, mounted by the root layout, presents it.
 * Closing keeps `screen`, so the content doesn't change while the sheet slides away.
 */
export const useHelpStore = create<HelpStore>((set) => ({
  open: false,
  screen: null,
  fromList: false,
  showList: () => set({ open: true, screen: null, fromList: true }),
  showScreen: (screen) => set({ open: true, screen, fromList: false }),
  pick: (screen) => set({ screen }),
  back: () => set({ screen: null }),
  hide: () => set({ open: false }),
}));
