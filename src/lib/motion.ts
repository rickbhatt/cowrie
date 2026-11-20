import {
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
