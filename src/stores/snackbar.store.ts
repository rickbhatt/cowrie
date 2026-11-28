import { create } from "zustand";

import type { Snackbar, SnackbarOptions } from "@/types";

/** How long a snackbar stays up (canvas: 5 s). */
export const SNACKBAR_DURATION_MS = 5000;

type SnackbarStore = {
  current: Snackbar | null;
  /** Shows a snackbar, replacing any that is up. Returns its id. */
  show: (options: SnackbarOptions) => number;
  /** Hides the snackbar; with an id, only if that one is still showing. */
  hide: (id?: number) => void;
  /** Runs the action (e.g. Undo) once and hides the snackbar. */
  runAction: (id: number) => void;
};

let nextId = 1;

/** One snackbar at a time (UI state). `SnackbarHost` renders it and times it out. */
export const useSnackbarStore = create<SnackbarStore>((set, get) => ({
  current: null,
  show: (options) => {
    const id = nextId++;
    set({ current: { ...options, id } });
    return id;
  },
  hide: (id) => {
    const { current } = get();
    if (!current || (id !== undefined && current.id !== id)) return;
    set({ current: null });
  },
  runAction: (id) => {
    const { current } = get();
    if (!current || current.id !== id) return;
    set({ current: null });
    current.onAction?.();
  },
}));

/** Shorthand for `useSnackbarStore.getState().show(...)`, usable outside React. */
export function showSnackbar(options: SnackbarOptions): number {
  return useSnackbarStore.getState().show(options);
}
