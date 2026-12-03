import {
  CONFETTI_COUNT,
  CONFETTI_MAX_DELAY_MS,
  CONFETTI_MAX_FALL_MS,
  confettiPieces,
} from "./confetti";

/** A repeatable stand-in for Math.random. */
function seeded(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

describe("confettiPieces", () => {
  const colors = ["#FFD23F", "#E0458A", "#0B7A6F"];

  it("lays out a burst inside the screen, using every colour", () => {
    const pieces = confettiPieces(colors, 400, seeded());
    expect(pieces).toHaveLength(CONFETTI_COUNT);
    expect(new Set(pieces.map((p) => p.color))).toEqual(new Set(colors));
    for (const piece of pieces) {
      expect(piece.x).toBeGreaterThanOrEqual(0);
      expect(piece.x + piece.width).toBeLessThanOrEqual(400);
      expect(piece.delayMs).toBeGreaterThanOrEqual(0);
      expect(piece.delayMs).toBeLessThanOrEqual(CONFETTI_MAX_DELAY_MS);
      expect(piece.fallMs).toBeLessThanOrEqual(CONFETTI_MAX_FALL_MS);
      if (piece.round) expect(piece.width).toBe(piece.height);
    }
    expect(new Set(pieces.map((p) => p.key)).size).toBe(CONFETTI_COUNT);
  });

  it("is the same for the same random numbers", () => {
    expect(confettiPieces(colors, 400, seeded(7))).toEqual(
      confettiPieces(colors, 400, seeded(7)),
    );
  });

  it("drops nothing without colours or width", () => {
    expect(confettiPieces([], 400)).toEqual([]);
    expect(confettiPieces(colors, 0)).toEqual([]);
  });
});
