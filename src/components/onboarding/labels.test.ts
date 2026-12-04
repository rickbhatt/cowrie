import { planFirstCycle } from "@/domain/cycles";

import {
  firstCyclePreview,
  isLastWelcomeSlide,
  WELCOME_SLIDES,
  welcomeDotsLabel,
  welcomeNextLabel,
  welcomeSlideAt,
} from "./labels";

describe("firstCyclePreview", () => {
  it("shows a calendar month as monthly", () => {
    expect(
      firstCyclePreview(
        planFirstCycle(
          { startDate: "2026-11-14", endDate: "2026-12-13" },
          "2026-11-22",
          1,
        ),
      ),
    ).toEqual({ range: "14 Nov – 13 Dec", repeat: "Repeats monthly" });
  });

  it("shows any other range by its days", () => {
    expect(
      firstCyclePreview(
        planFirstCycle(
          { startDate: "2026-11-10", endDate: "2026-12-24" },
          "2026-11-22",
          1,
        ),
      ).repeat,
    ).toBe("Repeats every 45 days");
    expect(
      firstCyclePreview(
        planFirstCycle(
          { startDate: "2026-11-22", endDate: "2026-11-22" },
          "2026-11-22",
          1,
        ),
      ).repeat,
    ).toBe("Repeats every 1 day");
  });
});

describe("welcome carousel copy", () => {
  it("has five slides, ending on offline and backup", () => {
    expect(WELCOME_SLIDES).toHaveLength(5);
    expect(WELCOME_SLIDES[0].title).toBe("Every rupee, in one tap");
    expect(WELCOME_SLIDES[4].title).toBe(
      "Works offline. Backed up to your Drive.",
    );
  });

  it("says Next until the last slide, then Get started", () => {
    expect(welcomeNextLabel(0, 5)).toBe("Next");
    expect(welcomeNextLabel(3, 5)).toBe("Next");
    expect(welcomeNextLabel(4, 5)).toBe("Get started");
    expect(isLastWelcomeSlide(3, 5)).toBe(false);
    expect(isLastWelcomeSlide(4, 5)).toBe(true);
  });

  it("reads the dots as a page count", () => {
    expect(welcomeDotsLabel(0, 5)).toBe("Page 1 of 5");
    expect(welcomeDotsLabel(4, 5)).toBe("Page 5 of 5");
  });

  it("picks the nearer slide mid-swipe and stays in range", () => {
    expect(welcomeSlideAt(0, 390, 5)).toBe(0);
    expect(welcomeSlideAt(194, 390, 5)).toBe(0);
    expect(welcomeSlideAt(196, 390, 5)).toBe(1);
    expect(welcomeSlideAt(390 * 4, 390, 5)).toBe(4);
    // Overscroll past either end.
    expect(welcomeSlideAt(-60, 390, 5)).toBe(0);
    expect(welcomeSlideAt(390 * 4 + 80, 390, 5)).toBe(4);
    // Before the first layout.
    expect(welcomeSlideAt(120, 0, 5)).toBe(0);
  });
});
