import { create } from "zustand";

type CyclePickerStore = {
  open: boolean;
  show: () => void;
  /** Called when the sheet has gone (closed by the user or after picking a cycle). */
  hide: () => void;
};

/**
 * Whether the cycle picker sheet is up (UI state). Home, Expenses and Insights open it from
 * their cycle switcher; `CyclePickerSheet` (mounted by the tabs layout) presents it.
 */
export const useCyclePickerStore = create<CyclePickerStore>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/** Opens the cycle picker. Usable outside React. */
export function openCyclePicker() {
  useCyclePickerStore.getState().show();
}
