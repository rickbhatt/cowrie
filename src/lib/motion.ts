import {
  Easing,
  useReducedMotion,
  withTiming,
  type ExitAnimationsValues,
  type LayoutAnimation,
  type LayoutAnimationsValues,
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

/** How long the amount field takes to glide back to the centre after it's cleared. */
export const GLIDE_MS = 220;

/**
 * Layout transition that slides a view sideways to its new place while its size changes at
 * once (a text field shouldn't animate its width: its text would scroll inside it). For the
 * amount field re-centring after the sheet clears or loads it.
 */
export function glideX(values: LayoutAnimationsValues): LayoutAnimation {
  "worklet";
  return {
    initialValues: {
      originX: values.currentOriginX,
      originY: values.targetOriginY,
      width: values.targetWidth,
      height: values.targetHeight,
    },
    animations: {
      originX: withTiming(values.targetOriginX, {
        duration: GLIDE_MS,
        easing: Easing.out(Easing.cubic),
      }),
    },
  };
}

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
