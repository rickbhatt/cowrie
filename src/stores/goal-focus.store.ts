import { create } from "zustand";

type GoalFocusStore = {
  /** The goal whose detail screen is in front, if any. */
  goalId: string | null;
  setGoalId: (goalId: string | null) => void;
};

/**
 * Which goal's detail screen the user is looking at (UI state). A goal that reaches its
 * target there gets the on-screen celebration in place of a notification.
 */
export const useGoalFocusStore = create<GoalFocusStore>((set) => ({
  goalId: null,
  setGoalId: (goalId) => set({ goalId }),
}));
