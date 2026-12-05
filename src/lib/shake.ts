import type { MotionSample, ShakeOptions } from "@/types";

/**
 * A deliberate shake, not handling: at least 0.6 s of swings that each change the reading by
 * 0.9 g or more. Measured on a Moto Edge 40 Neo: a phone at rest changes by about 0.02 g a
 * reading, picking it up or turning it over by up to about 0.8 g, a gentle shake by about
 * 1 g on average and a hard one by about 7 g. Short flicks (about half a second) stay below
 * the span, which also keeps clear of the phone's own chop and twist gestures.
 */
export const SHAKE_DEFAULTS: ShakeOptions = {
  swingForce: 0.9,
  minSwings: 6,
  minSpanMs: 600,
  maxPauseMs: 250,
  minStepMs: 50,
};

/**
 * Turns a stream of accelerometer readings into shakes: `push` returns true for the reading
 * that completes one.
 *
 * It looks at how much the reading changes from one to the next, not at the force itself.
 * Gravity hardly changes between readings, so a shake counts the same whichever way the phone
 * is held or swung; the force alone barely moves for a swing across gravity. A reading is a
 * swing when it differs from the one before by at least `swingForce`. A shake is a run of at
 * least `minSwings` swings covering `minSpanMs`, without a pause longer than `maxPauseMs`.
 * Readings closer than `minStepMs` to the last one used are skipped, so a faster sensor
 * doesn't shrink the change between readings.
 */
export function createShakeDetector(options: Partial<ShakeOptions> = {}) {
  const { swingForce, minSwings, minSpanMs, maxPauseMs, minStepMs } = {
    ...SHAKE_DEFAULTS,
    ...options,
  };
  let last: MotionSample | null = null;
  let swings: number[] = [];

  return {
    push(sample: MotionSample): boolean {
      const previous = last;
      if (previous && sample.timeMs - previous.timeMs < minStepMs) return false;
      last = sample;
      if (!previous || sample.timeMs - previous.timeMs > maxPauseMs) {
        swings = [];
        return false;
      }
      const change = Math.hypot(
        sample.x - previous.x,
        sample.y - previous.y,
        sample.z - previous.z,
      );
      const lastSwing = swings[swings.length - 1];
      if (lastSwing !== undefined && sample.timeMs - lastSwing > maxPauseMs) {
        swings = [];
      }
      if (change < swingForce) return false;
      swings.push(sample.timeMs);
      if (swings.length < minSwings || sample.timeMs - swings[0] < minSpanMs) {
        return false;
      }
      swings = [];
      return true;
    },
    /** Forgets readings seen so far (the listener paused, so they're stale). */
    reset() {
      last = null;
      swings = [];
    },
  };
}
