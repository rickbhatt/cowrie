/*
 * Confetti for a goal marked achieved: pure piece layout, so it's testable. The host
 * (`components/ui/confetti`) animates the pieces falling from above the screen.
 */

import type { ConfettiPiece } from "@/types";

/** How many pieces one burst drops. */
export const CONFETTI_COUNT = 36;

/** The latest a piece starts falling, and the longest a fall takes. */
export const CONFETTI_MAX_DELAY_MS = 200;
export const CONFETTI_MAX_FALL_MS = 1800;
const MIN_FALL_MS = 1300;

/** How long a burst lasts, start to the last piece gone. */
export const CONFETTI_TOTAL_MS = CONFETTI_MAX_DELAY_MS + CONFETTI_MAX_FALL_MS;

function between(random: () => number, min: number, max: number): number {
  return min + random() * (max - min);
}

/**
 * The pieces of one burst across a screen `width` wide: chunky rectangles and circles in
 * `colors` (taken in turn, so each colour shows), each with its own start, drift, sway,
 * spin, delay and fall time. `random` is injectable for tests.
 */
export function confettiPieces(
  colors: readonly string[],
  width: number,
  random: () => number = Math.random,
): ConfettiPiece[] {
  if (colors.length === 0 || width <= 0) return [];
  return Array.from({ length: CONFETTI_COUNT }, (_, index) => {
    const round = random() < 0.3;
    const size = round
      ? { width: 12, height: 12 }
      : { width: between(random, 9, 13), height: between(random, 15, 22) };
    return {
      key: index,
      color: colors[index % colors.length],
      round,
      ...size,
      x: between(random, 0, Math.max(0, width - size.width)),
      drift: between(random, -40, 40),
      sway: between(random, 6, 18),
      spin: between(random, 180, 540) * (random() < 0.5 ? -1 : 1),
      delayMs: Math.round(between(random, 0, CONFETTI_MAX_DELAY_MS)),
      fallMs: Math.round(between(random, MIN_FALL_MS, CONFETTI_MAX_FALL_MS)),
    };
  });
}
