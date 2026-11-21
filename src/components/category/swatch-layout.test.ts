import { SWATCH_MIN_GAP, swatchLayout } from "./swatch-layout";

/** The space between two dots for a row of 9 at `rowWidth`. */
function gapAt(rowWidth: number, size: number) {
  return (rowWidth - 10 - size * 9) / 8;
}

describe("swatchLayout", () => {
  it("keeps the canvas's 32 pt dots where they fit (390 pt screen: 350 row)", () => {
    const { size } = swatchLayout(350, 9);
    expect(size).toBe(32);
    expect(gapAt(350, size)).toBeGreaterThanOrEqual(SWATCH_MIN_GAP);
  });

  it("shrinks the dots on a 360 pt screen so the ring clears its neighbour", () => {
    const { size } = swatchLayout(320, 9);
    expect(size).toBe(29);
    expect(gapAt(320, size)).toBeGreaterThanOrEqual(SWATCH_MIN_GAP);
  });

  it("never goes below 16 pt", () => {
    expect(swatchLayout(100, 9).size).toBe(16);
    expect(swatchLayout(0, 9).size).toBe(16);
  });

  it("makes each touch area 44 pt tall without overlapping its neighbours", () => {
    for (const width of [280, 320, 350, 400]) {
      const { size, hitSlop } = swatchLayout(width, 9);
      expect(size + hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(44);
      expect(hitSlop.left + hitSlop.right).toBeLessThanOrEqual(
        Math.max(0, gapAt(width, size)),
      );
    }
  });
});
