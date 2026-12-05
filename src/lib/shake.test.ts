import type { MotionSample } from "@/types";

import { createShakeDetector } from "./shake";

/** Readings every 20 ms, as the listener asks for. */
const STEP = 20;
/** The reading that completes a shake started at 0: the first one at least 250 ms in. */
const FIRST = 260;

const rest = (timeMs: number): MotionSample => ({ x: 0, y: 0, z: 1, timeMs });

/** Side to side: gravity on z, plus `force` g on x that flips direction each reading. */
const swing = (timeMs: number, force = 1.2): MotionSample => ({
  x: (timeMs / STEP) % 2 === 0 ? force : -force,
  y: 0,
  z: 1,
  timeMs,
});

/** Readings from `from` to `to` (both included), `STEP` apart. */
const times = (from: number, to: number) =>
  Array.from({ length: (to - from) / STEP + 1 }, (_, i) => from + i * STEP);

/** Pushes every sample and returns the times of those that completed a shake. */
function shakesIn(samples: MotionSample[], detector = createShakeDetector()) {
  return samples.filter((s) => detector.push(s)).map((s) => s.timeMs);
}

describe("createShakeDetector", () => {
  it("ignores a phone at rest", () => {
    expect(shakesIn(times(0, 3000).map(rest))).toEqual([]);
  });

  it("finds a quarter second of firm shaking", () => {
    expect(shakesIn(times(0, 400).map((t) => swing(t)))).toEqual([FIRST]);
  });

  it("counts readings below resting too (the phone dropping)", () => {
    const drop = (t: number) => ({ x: 0, y: 0, z: 0.5, timeMs: t });
    expect(shakesIn(times(0, 300).map(drop))).toEqual([FIRST]);
  });

  it("ignores movement below the threshold", () => {
    // sqrt(1 + 0.6²) ≈ 1.17 g: a gentle sway, not a shake.
    expect(shakesIn(times(0, 2000).map((t) => swing(t, 0.6)))).toEqual([]);
  });

  it("still finds a shake when some readings miss the jolts", () => {
    // Every fourth reading lands near resting.
    const samples = times(0, 400).map((t) =>
      (t / STEP) % 4 === 3 ? rest(t) : swing(t),
    );
    expect(shakesIn(samples)).toEqual([FIRST]);
  });

  it("ignores single bumps, like steps or setting the phone down", () => {
    const samples = times(0, 3000).map((t) =>
      // Two hard readings every half second.
      t % 500 < 2 * STEP ? swing(t, 3) : rest(t),
    );
    expect(shakesIn(samples)).toEqual([]);
  });

  it("needs the readings to cover the minimum span", () => {
    // Moving from the start, but stopped before 250 ms.
    const samples = times(0, 600).map((t) => (t < 200 ? swing(t) : rest(t)));
    expect(shakesIn(samples)).toEqual([]);
  });

  it("waits out the cooldown before the next shake", () => {
    const samples = times(0, 3000).map((t) => swing(t));
    // 260 completes one (the first reading 250 ms in); nothing counts until 1760, and 260 ms of readings after that make the next.
    expect(shakesIn(samples)).toEqual([FIRST, 2020]);
  });

  it("finds a shake at Android's normal sensor rate (a reading every 80 ms)", () => {
    const slow = Array.from({ length: 8 }, (_, i) => i * 80);
    // Every fourth reading misses the jolts.
    const samples = slow.map((t, i) =>
      i % 4 === 3 ? rest(t) : { x: i % 2 ? -1.2 : 1.2, y: 0, z: 1, timeMs: t },
    );
    // 0–240 cover only 240 ms; 320 is the first reading 250 ms in.
    expect(shakesIn(samples)).toEqual([320]);
  });

  it("forgets earlier readings after reset", () => {
    const detector = createShakeDetector();
    times(0, 200).forEach((t) => detector.push(swing(t)));
    detector.reset();
    expect(detector.push(swing(220))).toBe(false);
  });

  it("takes custom thresholds", () => {
    const detector = createShakeDetector({ movingForce: 0.1 });
    expect(
      shakesIn(
        times(0, 400).map((t) => swing(t, 0.6)),
        detector,
      ),
    ).toEqual([FIRST]);
  });
});
