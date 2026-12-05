import type { MotionSample } from "@/types";

import { createShakeDetector } from "./shake";

/** Android's normal sensor rate on a Moto Edge 40 Neo: a reading about every 65 ms. */
const STEP = 65;

type Vector = [number, number, number];

/** Gravity with the phone held upright in portrait. */
const UPRIGHT: Vector = [0, 1, 0];

/**
 * Readings of a phone swung back and forth along `direction`: gravity plus `force` g of
 * acceleration that rises and falls `perSecond` times a second, like a real shake, so many
 * readings fall between the peaks. `phase` (0–1) moves where the readings fall in the swing.
 */
function swinging({
  direction,
  force,
  perSecond = 3.5,
  seconds,
  phase = 0,
  step = STEP,
  gravity = UPRIGHT,
}: {
  direction: Vector;
  force: number;
  perSecond?: number;
  seconds: number;
  phase?: number;
  step?: number;
  gravity?: Vector;
}): MotionSample[] {
  const length = Math.hypot(...direction);
  const samples: MotionSample[] = [];
  for (let timeMs = 0; timeMs <= seconds * 1000; timeMs += step) {
    const a = force * Math.sin(2 * Math.PI * (perSecond * (timeMs / 1000) + phase));
    const [x, y, z] = gravity.map((g, i) => g + (a * direction[i]) / length);
    samples.push({ x, y, z, timeMs });
  }
  return samples;
}

const still = (seconds: number, gravity = UPRIGHT): MotionSample[] =>
  swinging({ direction: [1, 0, 0], force: 0, seconds, gravity });

/** Readings recorded on the phone, as [timeMs, x, y, z]. */
const recorded = (rows: number[][]): MotionSample[] =>
  rows.map(([timeMs, x, y, z]) => ({ x, y, z, timeMs }));

/** A gentle side-to-side shake, phone flat in the hand. */
const GENTLE_SHAKE = recorded([
  [707783184, 0.023, 0.196, 0.828], [707783249, 0.391, 0.079, 1.174],
  [707783315, 0.328, 0.042, 1.096], [707783380, -0.179, 0.022, 0.82],
  [707783446, -1.014, 0.163, 0.862], [707783511, 1.222, -0.07, 0.86],
  [707783577, 1.025, 0.228, 1.012], [707783642, -0.237, 0.032, 0.686],
  [707783708, -0.932, 0.049, 1.118], [707783773, 1.269, 0.082, 1.145],
  [707783839, 0.565, 0.141, 0.884], [707783905, -0.521, 0.013, 0.919],
  [707783970, -0.338, -0.087, 1.035], [707784036, 1.369, 0.213, 1.291],
  [707784101, 0.059, 0.05, 0.546], [707784167, -0.889, 0.002, 1.097],
]);

/** Picking the phone up and turning it in the hand between shakes. */
const HANDLING = recorded([
  [707854013, 0.155, 0.266, 0.947], [707854078, 0.304, 0.343, 1.14],
  [707854144, 0.349, 0.435, 0.954], [707854209, -0.056, 0.283, 0.766],
  [707854275, 0.441, 0.397, 0.822], [707854340, 0.389, 0.271, 0.509],
  [707854406, -0.115, 0.355, 0.896], [707854471, -0.221, 0.148, 1.256],
  [707854537, -0.378, 0.196, 1.251], [707854602, -0.521, 0.334, 0.518],
  [707854668, -0.41, 0.288, 0.836], [707854734, -0.629, 0.402, 0.391],
  [707854799, -0.49, 0.312, 0.911], [707854865, -0.425, 0.427, 0.682],
  [707854930, -0.614, 0.434, 0.74], [707854996, -0.378, 0.364, 0.864],
  [707855061, -0.568, 0.438, 0.683], [707855127, -0.408, 0.143, 0.75],
  [707855192, -0.027, 0.117, 0.916], [707855258, 0.097, 0.001, 1.088],
  [707855323, 0.062, -0.44, 1.045],
]);

/** A half-second wrist flick that turns the phone over and back. */
const FLICK = recorded([
  [707829113, 0.08, 0.672, 0.651], [707829179, 0.1, 0.453, 0.964],
  [707829244, 0.411, 0.457, 1.261], [707829310, 0.584, 0.761, 0.096],
  [707829376, 0.594, 0.774, 0.194], [707829441, -0.608, -0.007, -0.347],
  [707829507, -0.595, -0.144, 2.075], [707829572, -1.416, -0.245, 1.6],
  [707829638, -0.073, 0.375, -0.437], [707829703, -0.312, 0.32, -1.705],
  [707829769, -0.627, -0.2, 2.396], [707829834, -0.21, 0.046, 1.956],
]);

/** Pushes every sample and returns the times of those that completed a shake. */
function shakesIn(samples: MotionSample[], detector = createShakeDetector()) {
  return samples.filter((s) => detector.push(s)).map((s) => s.timeMs);
}

const PHASES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

describe("createShakeDetector", () => {
  it("ignores a phone at rest", () => {
    expect(shakesIn(still(5))).toEqual([]);
  });

  it("finds a gentle shake whichever way it's swung", () => {
    const directions: Record<string, Vector> = {
      "side to side, across gravity": [1, 0, 0],
      "up and down, along gravity": [0, 1, 0],
      "towards and away from the face": [0, 0, 1],
      diagonal: [1, 1, 1],
    };
    for (const [name, direction] of Object.entries(directions)) {
      for (const phase of PHASES) {
        const shakes = shakesIn(swinging({ direction, force: 1.3, seconds: 1, phase }));
        expect({ name, phase, found: shakes.length > 0 }).toEqual({
          name,
          phase,
          found: true,
        });
        // Within a second of shaking: 600 ms of swings plus the first readings.
        expect(shakes[0]).toBeLessThanOrEqual(1000);
      }
    }
  });

  it("finds a gentle shake with the phone flat", () => {
    expect(
      shakesIn(
        swinging({ direction: [1, 0, 0], force: 1.3, seconds: 1, gravity: [0, 0, 1] }),
      ),
    ).not.toEqual([]);
  });

  it("finds a gentle shake recorded on the phone", () => {
    expect(shakesIn(GENTLE_SHAKE)).not.toEqual([]);
  });

  it("finds a hard shake", () => {
    expect(
      shakesIn(swinging({ direction: [1, 0, 0], force: 6, seconds: 1 })),
    ).not.toEqual([]);
  });

  it("ignores mild movement, however long", () => {
    for (const phase of PHASES) {
      expect(
        shakesIn(swinging({ direction: [1, 1, 0], force: 0.4, seconds: 5, phase })),
      ).toEqual([]);
    }
  });

  it("ignores picking up and turning the phone, recorded on the phone", () => {
    expect(shakesIn(HANDLING)).toEqual([]);
  });

  it("ignores a short flick, even a hard one", () => {
    expect(shakesIn(FLICK)).toEqual([]);
    expect(
      shakesIn(swinging({ direction: [1, 0, 0], force: 6, seconds: 0.4 })),
    ).toEqual([]);
  });

  it("ignores bumps with pauses between them, like steps", () => {
    const bump = (start: number): MotionSample[] =>
      swinging({ direction: [0, 1, 0], force: 2, seconds: 0.2 }).map((s) => ({
        ...s,
        timeMs: s.timeMs + start,
      }));
    const samples = [0, 500, 1000, 1500, 2000].flatMap((start, i) => [
      ...bump(start),
      ...still(0.25).map((s) => ({ ...s, timeMs: s.timeMs + start + 260 + i })),
    ]);
    expect(shakesIn(samples)).toEqual([]);
  });

  it("finds the same shake when the sensor reads faster", () => {
    expect(
      shakesIn(swinging({ direction: [1, 0, 0], force: 1.3, seconds: 1, step: 20 })),
    ).not.toEqual([]);
  });

  it("starts again after a pause in the readings", () => {
    const first = swinging({ direction: [1, 0, 0], force: 1.3, seconds: 0.4 });
    const second = swinging({ direction: [1, 0, 0], force: 1.3, seconds: 0.4 }).map(
      (s) => ({ ...s, timeMs: s.timeMs + 1000 }),
    );
    expect(shakesIn([...first, ...second])).toEqual([]);
  });

  it("needs a fresh run of swings for the next shake", () => {
    const shakes = shakesIn(swinging({ direction: [1, 0, 0], force: 1.3, seconds: 3 }));
    expect(shakes.length).toBeGreaterThan(1);
    for (let i = 1; i < shakes.length; i++) {
      expect(shakes[i] - shakes[i - 1]).toBeGreaterThanOrEqual(600);
    }
  });

  it("forgets earlier readings after reset", () => {
    const detector = createShakeDetector();
    const samples = swinging({ direction: [1, 0, 0], force: 1.3, seconds: 1 });
    const firstHalf = samples.filter((s) => s.timeMs < 500);
    const secondHalf = samples.filter((s) => s.timeMs >= 500);
    firstHalf.forEach((s) => detector.push(s));
    detector.reset();
    expect(secondHalf.some((s) => detector.push(s))).toBe(false);
  });

  it("takes custom thresholds", () => {
    const gentle = swinging({ direction: [1, 0, 0], force: 0.4, seconds: 1 });
    expect(shakesIn(gentle)).toEqual([]);
    expect(shakesIn(gentle, createShakeDetector({ swingForce: 0.3 }))).not.toEqual([]);
  });
});
