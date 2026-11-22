import { planFirstCycle } from "@/domain/cycles";

import { firstCyclePreview } from "./labels";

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
