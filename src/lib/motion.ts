import type { WithSpringConfig } from "react-native-reanimated";

/**
 * Spring for things that slide inside a container (segment thumb, switch thumb, progress
 * fill): quick, and clamped so it never overshoots past its end and out of the container.
 */
export const CLAMPED_SPRING: WithSpringConfig = {
  damping: 20,
  stiffness: 260,
  overshootClamping: true,
};
