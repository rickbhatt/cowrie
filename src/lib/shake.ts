import type { MotionSample, ShakeOptions } from "@/types";

/**
 * A firm half-second of shaking, not hard jolts: most readings in the last half second at
 * least a third of a g away from resting. Walking, a tap or putting the phone down move it
 * for a moment, not for most of half a second.
 */
export const SHAKE_DEFAULTS: ShakeOptions = {
  movingForce: 0.33,
  windowMs: 500,
  minSpanMs: 250,
  movingShare: 0.75,
  cooldownMs: 1500,
};

/**
 * Turns a stream of accelerometer readings into shakes: `push` returns true for the reading
 * that completes one. A reading is moving when its force differs from resting (1 g) by at
 * least `movingForce`. A shake is at least `movingShare` of the readings in the last
 * `windowMs` moving, once those readings cover `minSpanMs`.
 *
 * It looks at the share of moving readings, not at single peaks, so a missed reading doesn't
 * lose the shake: peaks last about as long as the gap between readings, and counting them
 * depended on where the readings fell.
 */
export function createShakeDetector(options: Partial<ShakeOptions> = {}) {
  const { movingForce, windowMs, minSpanMs, movingShare, cooldownMs } = {
    ...SHAKE_DEFAULTS,
    ...options,
  };
  let readings: { timeMs: number; moving: boolean }[] = [];
  let quietUntil = -Infinity;

  return {
    push({ x, y, z, timeMs }: MotionSample): boolean {
      if (timeMs < quietUntil) return false;
      const force = Math.sqrt(x * x + y * y + z * z);
      const moving = Math.abs(force - 1) >= movingForce;
      readings = readings.filter((r) => timeMs - r.timeMs <= windowMs);
      readings.push({ timeMs, moving });
      if (timeMs - readings[0].timeMs < minSpanMs) return false;
      const movingCount = readings.filter((r) => r.moving).length;
      if (movingCount < movingShare * readings.length) return false;
      readings = [];
      quietUntil = timeMs + cooldownMs;
      return true;
    },
    /** Forgets readings seen so far (the listener paused, so they're stale). */
    reset() {
      readings = [];
    },
  };
}
