import { isRevealed } from "./scroll-reveal";

describe("isRevealed", () => {
  const card = { top: 1000, height: 400 };

  it("is false while the card is below the fold", () => {
    expect(isRevealed(card, 0, 800)).toBe(false);
  });

  it("is false with less than half the card showing", () => {
    // Bottom edge at 1160: 160 of 400 showing.
    expect(isRevealed(card, 360, 800)).toBe(false);
  });

  it("is true once half the card is on screen", () => {
    // Bottom edge at 1200: 200 of 400 showing.
    expect(isRevealed(card, 400, 800)).toBe(true);
  });

  it("only counts the visible height (above the tab bar)", () => {
    // Seen on device: the viewport is 960 tall but the tab bar covers its last 116, so a
    // donut card at 712 (470 tall) is half "in the viewport" yet hidden behind the bar.
    expect(isRevealed({ top: 712, height: 470 }, 0, 960)).toBe(true);
    expect(isRevealed({ top: 712, height: 470 }, 0, 960 - 116)).toBe(false);
  });

  it("is true for a card already on screen", () => {
    expect(isRevealed({ top: 100, height: 300 }, 0, 800)).toBe(true);
  });

  it("is false before anything has been measured", () => {
    expect(isRevealed(card, 0, 0)).toBe(false);
    expect(isRevealed({ top: 0, height: 0 }, 0, 800)).toBe(false);
  });

  it("takes another share", () => {
    expect(isRevealed(card, 360, 800, 0.4)).toBe(true);
  });
});
