import { create } from "zustand";

import type { AppIcon } from "@/theme/icons";

/** How long a snackbar stays up (canvas: 5 s). */
export const SNACKBAR_DURATION_MS = 5000;

/**
 * What the snackbar reports: "success" (saved, added), "error" (couldn't …) or "info"
 * (everything else, e.g. "… deleted" with Undo). Sets the badge colour and default icon.
 */
export type SnackbarTone = "success" | "error" | "info";

export type SnackbarOptions = {
  message: string;
  /** Defaults to "info". */
  tone?: SnackbarTone;
  /** Overrides the tone's icon, e.g. "delete" for "… deleted". */
  icon?: AppIcon;
  /** e.g. "Undo". Shown only with `onAction`. */
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
};

export type Snackbar = SnackbarOptions & { id: number };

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
