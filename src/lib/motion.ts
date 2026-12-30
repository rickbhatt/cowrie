import {
  LinearTransition,
  useReducedMotion,
  withTiming,
  type ExitAnimationsValues,
  type LayoutAnimation,
  type WithSpringConfig,
} from "react-native-reanimated";

/**
 * Spring for things that slide inside a container (segment thumb, switch thumb, progress
 * fill): quick, and clamped so it never overshoots past its end and out of the container.
 */
export const CLAMPED_SPRING: WithSpringConfig = {
  damping: 20,
  stiffness: 260,
  overshootClamping: true,
};

/** How long a deleted row takes to collapse (canvas: 200 ms). */
export const COLLAPSE_MS = 200;

/**
 * Exit animation for a list row that's been deleted: it fades and folds its height to 0, so
 * the rows below slide up. Use with `overflow-hidden` on the row.
 */
export function collapseOut(values: ExitAnimationsValues): LayoutAnimation {
  "worklet";
  return {
    initialValues: { height: values.currentHeight, opacity: 1 },
    animations: {
      height: withTiming(0, { duration: COLLAPSE_MS }),
      opacity: withTiming(0, { duration: COLLAPSE_MS * 0.6 }),
    },
  };
}

/**
 * Layout transition for a list card and the rows left in it while deleted rows collapse:
 * the card shrinks with them instead of clipping them at once, and the rows below slide up.
 */
export const SETTLE = LinearTransition.duration(COLLAPSE_MS);

/**
 * Exit animation for a card that leaves an absolutely positioned list (a goal marked
 * achieved): it fades and shrinks a little while the cards below spring up into its place.
 */
export function foldOut(): LayoutAnimation {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: {
      opacity: withTiming(0, { duration: COLLAPSE_MS }),
      transform: [{ scale: withTiming(0.94, { duration: COLLAPSE_MS }) }],
    },
  };
}

/** How long the old ledger fades into the new one when the ledger is switched. */
export const LEDGER_FADE_MS = 200;

/** Summary amounts count up over this long (canvas: 600 ms, ease-out). */
export const COUNT_UP_MS = 600;

/** Delay between one daily bar starting to grow and the next (canvas: 15 ms). */
export const BAR_STAGGER_MS = 15;

/** How long a Save button shows its check before the sheet closes. */
export const SAVE_CONFIRM_MS = 400;

/**
 * Whether the system "reduce motion" setting is on. Reanimated animations already follow it
 * (`ReduceMotion.System` is their default); JS-driven motion (`useTween`) asks this.
 */
export function useReduceMotion(): boolean {
  return useReducedMotion();
}

/** Ease-out cubic: fast at first, settling into the end. `t` is clamped to 0–1. */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

/** The value `t` (0–1) of the way from `from` to `to`, eased out. */
export function tweenValue(from: number, to: number, t: number): number {
  return from + (to - from) * easeOutCubic(t);
}
