import { CATEGORY_COLOR_KEYS } from "@/theme";

import {
  achievedGoalCaption,
  cycleClosedNotice,
  DELETE_GOAL_DESCRIPTION,
  deleteGoalsDescription,
  deleteGoalsTitle,
  deleteGoalTitle,
  GOAL_ICON_CHOICES,
  GOAL_ACHIEVED_HINT,
  goalAchievedMessage,
  goalAchievedTitle,
  goalAddedMessage,
  goalAmount,
  goalCardLabel,
  goalDeletedMessage,
  goalPercent,
  goalReachedNotice,
  goalReopenedMessage,
  goalsDeletedMessage,
  goalSectionLabel,
  goalTabOptions,
  goalStatus,
  goalsRowCaption,
  goalTargetCaption,
  markAchievedDescription,
  markAchievedTitle,
  newGoalColor,
  startingHint,
} from "./labels";

type StatusInput = Parameters<typeof goalStatus>[0];

function view(overrides: {
  reached?: boolean;
  targetDate?: string | null;
  track?: StatusInput["track"];
  finish?: StatusInput["finish"];
}): StatusInput {
  return {
    goal: { targetDate: overrides.targetDate ?? null },
    progress: {
      reached: overrides.reached ?? false,
    } as StatusInput["progress"],
    track: overrides.track ?? null,
    finish: overrides.finish ?? null,
  };
}

describe("goal icons and colours", () => {
  it("offers the canvas's fourteen icons, flag last", () => {
    expect(GOAL_ICON_CHOICES).toHaveLength(14);
    expect(GOAL_ICON_CHOICES.at(-1)).toBe("flag");
    expect(new Set(GOAL_ICON_CHOICES).size).toBe(14);
  });

  it("starts at violet, then the next hue no goal uses", () => {
    expect(newGoalColor([], CATEGORY_COLOR_KEYS)).toBe("violet");
    const next = newGoalColor([{ color: "violet" }], CATEGORY_COLOR_KEYS);
    expect(next).not.toBe("violet");
    expect(CATEGORY_COLOR_KEYS.indexOf(next)).toBe(
      CATEGORY_COLOR_KEYS.indexOf("violet") + 1,
    );
  });

  it("wraps round to the least used hue once every one is taken", () => {
    const all = CATEGORY_COLOR_KEYS.map((color) => ({ color }));
    expect(newGoalColor(all, CATEGORY_COLOR_KEYS)).toBe("violet");
    const fewer = all.filter((g) => g.color !== "orange");
    expect(newGoalColor(fewer, CATEGORY_COLOR_KEYS)).toBe("orange");
  });
});

describe("goal card copy", () => {
  it("shows exact amounts, with paise only when there are some", () => {
    expect(goalAmount(9_206_240)).toBe("₹92,062.40");
    expect(goalAmount(15_000_000)).toBe("₹1,50,000");
    expect(goalAmount(-200_000)).toBe("-₹2,000");
  });

  it("names the target month, or says there is none", () => {
    expect(goalTargetCaption("2027-06-30")).toBe("By 30 Jun 2027");
    expect(goalTargetCaption(null)).toBe("No target date");
  });

  it("rounds the percent down, never below 0, past 100 when over", () => {
    expect(goalPercent(0.6137)).toBe("61%");
    expect(goalPercent(0.999)).toBe("99%");
    expect(goalPercent(1)).toBe("100%");
    expect(goalPercent(1.12)).toBe("112%");
    expect(goalPercent(0)).toBe("0%");
    expect(goalPercent(-0.2)).toBe("0%");
    expect(goalPercent(null)).toBe("0%");
  });

  it("labels the sections and the achieved rows", () => {
    expect(goalSectionLabel("Active", 3)).toBe("Active · 3");
    expect(achievedGoalCaption(6_500_000, "2026-08-14")).toBe(
      "₹65,000 · Aug 2026",
    );
  });

  it("labels the tabs with their counts", () => {
    expect(goalTabOptions(3, 0)).toEqual([
      { value: "active", label: "Active · 3" },
      { value: "achieved", label: "Achieved · 0" },
    ]);
  });

  it("reads a card out in one line", () => {
    expect(
      goalCardLabel({
        name: "Emergency fund",
        percent: "61%",
        savedPaise: 9_206_200,
        targetPaise: 15_000_000,
        status: "Behind",
        pinned: true,
      }),
    ).toBe("Emergency fund, 61%, ₹92,062 of ₹1,50,000, Behind, pinned to Home");
    expect(
      goalCardLabel({
        name: "Bike",
        percent: "0%",
        savedPaise: 0,
        targetPaise: 100,
        status: null,
        pinned: false,
      }),
    ).toBe("Bike, 0%, ₹0 of ₹1");
  });
});

describe("goalStatus", () => {
  it("says the target is reached before anything else", () => {
    expect(
      goalStatus(
        view({ reached: true, targetDate: "2027-01-01", track: "behind" }),
      ),
    ).toEqual({ label: "Target reached", tone: "success" });
  });

  it("tracks a goal with a target date", () => {
    const dated = (track: StatusInput["track"]) =>
      goalStatus(view({ targetDate: "2027-04-30", track }));
    expect(dated("on-track")).toEqual({ label: "On track", tone: "success" });
    expect(dated("behind")).toEqual({ label: "Behind", tone: "warning" });
    expect(dated("reached")).toEqual({
      label: "Target reached",
      tone: "success",
    });
    expect(dated("unknown")).toEqual({
      label: "Not enough data yet",
      tone: "neutral",
    });
    expect(dated(null)).toBeNull();
  });

  it("projects a goal without a target date", () => {
    const open = (finish: StatusInput["finish"]) =>
      goalStatus(view({ finish }));
    expect(
      open({ kind: "cycles", cyclesNeeded: 6, finishDate: "2027-04-29" }),
    ).toEqual({ label: "~6 cycles · Apr 2027", tone: "neutral" });
    expect(
      open({ kind: "cycles", cyclesNeeded: 1, finishDate: "2026-12-29" }),
    ).toEqual({ label: "~1 cycle · Dec 2026", tone: "neutral" });
    expect(open({ kind: "no-history" })?.label).toBe("Not enough data yet");
    expect(open({ kind: "no-savings" })?.label).toBe("No savings yet");
    expect(open({ kind: "too-far" })?.label).toBe("Far off at this pace");
    expect(open({ kind: "reached" })?.tone).toBe("success");
    expect(open({ kind: "achieved" })).toBeNull();
    expect(open(null)).toBeNull();
  });
});

describe("Settings row and messages", () => {
  it("counts active and achieved goals", () => {
    expect(goalsRowCaption(0, 0)).toBe("No goals yet");
    expect(goalsRowCaption(2, 1)).toBe("2 active · 1 achieved");
    expect(goalsRowCaption(3, 0)).toBe("3 active");
    expect(goalsRowCaption(0, 1)).toBe("1 achieved");
  });

  it("names the goal in snackbars and the delete dialog", () => {
    expect(goalAddedMessage("  New phone ")).toBe("New phone added");
    expect(goalDeletedMessage("Emergency fund")).toBe("Emergency fund deleted");
    expect(deleteGoalTitle("Emergency fund")).toBe("Delete Emergency fund?");
    expect(goalAchievedMessage("New phone")).toBe(
      "New phone moved to Achieved",
    );
  });

  it("says marking a goal achieved closes it with its money, and reopening it", () => {
    expect(markAchievedTitle("New phone")).toBe("Mark New phone as achieved?");
    expect(markAchievedDescription(83_400_00)).toBe(
      "₹83,400 stays in this goal. If you want any of it back in your savings, take it out first. You can reopen the goal later.",
    );
    expect(goalAchievedTitle("2026-11-14")).toBe("Achieved on 14 Nov 2026");
    expect(GOAL_ACHIEVED_HINT).toMatch(/Reopen it/);
    expect(goalReopenedMessage("New phone")).toBe(
      "New phone moved back to Active",
    );
  });

  it("counts goals in the bulk delete dialog and snackbar", () => {
    expect(deleteGoalsTitle(2)).toBe("Delete 2 goals?");
    expect(deleteGoalsTitle(1)).toBe("Delete 1 goal?");
    expect(deleteGoalsDescription(1)).toBe(DELETE_GOAL_DESCRIPTION);
    expect(deleteGoalsDescription(3)).toBe(
      "The goals, their edited amounts and the money you added to them are removed. Your expenses and income stay as they are.",
    );
    expect(goalsDeletedMessage(["Goa", "Phone"])).toBe("2 goals deleted");
    expect(goalsDeletedMessage(["Goa"])).toBe("Goa deleted");
  });
});

describe("cycleClosedNotice", () => {
  const goal = (id: string, name: string) => ({
    id,
    name,
    countsFrom: "2026-11-14",
    achievedOn: null,
  });

  it("names the one goal and opens it", () => {
    expect(
      cycleClosedNotice({
        savedPaise: 8_200_00,
        goals: [goal("p", "New phone")],
      }),
    ).toEqual({
      title: "Cycle closed",
      body: "₹8,200 saved toward New phone.",
      url: "/goals/p",
    });
  });

  it("counts several goals and opens Goals", () => {
    expect(
      cycleClosedNotice({
        savedPaise: 1_25_000_00,
        goals: [goal("p", "New phone"), goal("b", "Bike"), goal("c", "Car")],
      }),
    ).toEqual({
      title: "Cycle closed",
      body: "₹1,25,000 saved toward 3 goals.",
      url: "/goals",
    });
  });
});

describe("goalReachedNotice", () => {
  const phone = { id: "p", name: "New phone", targetPaise: 80_000_00 };
  const bike = { id: "b", name: "Bike", targetPaise: 1_20_000_00 };
  const car = { id: "c", name: "Car", targetPaise: 5_00_000_00 };

  it("names one goal's target and opens that goal", () => {
    expect(goalReachedNotice([phone])).toEqual({
      title: "Goal reached",
      body: "New phone reached its ₹80,000 target.",
      url: "/goals/p",
    });
  });

  it("lists several goals in one notification that opens Goals", () => {
    expect(goalReachedNotice([phone, bike])).toEqual({
      title: "Goals reached",
      body: "New phone and Bike reached their targets.",
      url: "/goals",
    });
    expect(goalReachedNotice([phone, bike, car]).body).toBe(
      "New phone, Bike and Car reached their targets.",
    );
  });
});

describe("startingHint", () => {
  it("says this cycle for a new goal, or one started in the running cycle", () => {
    const hint =
      "Money you'd saved before this cycle. What you save from then on is added as each cycle ends.";
    expect(startingHint(null, "2026-11-25")).toBe(hint);
    expect(startingHint("2026-11-25", "2026-11-25")).toBe(hint);
  });

  it("names the start date once that cycle has finished", () => {
    expect(startingHint("2026-10-25", "2026-11-25")).toMatch(
      /^Money you'd saved before 25 Oct\./,
    );
  });
});
