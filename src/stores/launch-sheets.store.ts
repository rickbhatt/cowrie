import { create } from "zustand";

type LaunchSheetsStore = {
  /** The feature announcement sheet came up this launch. */
  announcementShown: boolean;
  /** Play's update sheet was offered this launch. */
  updateOffered: boolean;
  markAnnouncementShown: () => void;
  markUpdateOffered: () => void;
};

/**
 * Sheets the app put up by itself this launch (UI state, not saved). The rating prompt stays
 * away on a launch that already showed one, so the user isn't met with sheet after sheet.
 */
export const useLaunchSheetsStore = create<LaunchSheetsStore>((set) => ({
  announcementShown: false,
  updateOffered: false,
  markAnnouncementShown: () => set({ announcementShown: true }),
  markUpdateOffered: () => set({ updateOffered: true }),
}));
