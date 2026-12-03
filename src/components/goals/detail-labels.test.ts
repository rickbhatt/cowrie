import type { GoalCycleRow, GoalEntry, GoalView } from "@/types";

import {
  cycleRowMeta,
  cycleSheetHint,
  deleteEntryDescription,
  goalDetailCaption,
  goalHistory,
  goalLeftLabel,
  goalPlanLines,
  historyRowLabel,
  liveAmountLabel,
  maxWithdrawalPaise,
  moneySheetSubtitle,
  moneySheetTitle,
  pinCaption,
  signedGoalAmount,
  withdrawalLimitMessage,
} from "./detail-labels";

function cycleRow(
  startDate: string,
  endDate: string,
  incomePaise: number,
  spentPaise: number,
): GoalCycleRow {
  return {
    id: startDate,
    ledgerId: "l",
    startDate,
    endDate,
    budgetPaise: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    deletedAt: null,
    incomePaise,
    spentPaise,
  } as GoalCycleRow;
}

function deposit(
  id: string,
  date: string,
  amountPaise: number,
  note: string | null = null,
): GoalEntry {
  return {
    id,
    goalId: "g",
    ledgerId: "l",
    kind: "manual",
    date,
    amountPaise,
    note,
  } as GoalEntry;
}

describe("goal detail header", () => {
  it("captions the target, with or without a date", () => {
    expect(goalDetailCaption(1_50_000_00, "2027-06-27")).toBe(
      "Target ₹1,50,000 · by 27 Jun 2027",
    );
    expect(goalDetailCaption(80_000_00, null)).toBe("Target ₹80,000 · no date");
  });

  it("says what's left, or how far past the target it is", () => {
    expect(goalLeftLabel(92_062_00, 1_50_000_00)).toEqual({
      label: "₹57,938 to go",
      reached: false,
    });
    expect(goalLeftLabel(83_400_00, 80_000_00)).toEqual({
      label: "₹3,400 over target",
      reached: true,
    });
    expect(goalLeftLabel(80_000_00, 80_000_00)).toEqual({
      label: "Target reached",
      reached: true,
    });
    expect(goalLeftLabel(-500_00, 1_000_00).label).toBe("₹1,500 to go");
  });

  it("captions Show on Home", () => {
    expect(pinCaption(true, null)).toBe("Its progress shows on Home");
    expect(pinCaption(false, null)).toBe("Shows its progress on Home");
    expect(pinCaption(false, "New phone")).toBe(
      "Shows its progress on Home, in place of New phone",
    );
  });
});

describe("goalHistory", () => {
  const goal = { startingPaise: 46_600_00, countsFrom: "2026-05-30" };
  const may = cycleRow("2026-05-30", "2026-06-29", 50_000_00, 40_200_00);
  const jul = cycleRow("2026-07-30", "2026-08-29", 30_000_00, 31_200_00);
  const aug = cycleRow("2026-08-30", "2026-09-29", 50_000_00, 36_700_00);
  const sep = cycleRow("2026-09-30", "2026-10-29", 0, 1_000_00);
  const view = {
    goal,
    progress: {
      counted: [
        {
          cycle: may,
          livePaise: 9_800_00,
          amountPaise: 9_800_00,
          overridden: false,
        },
        { cycle: jul, livePaise: 0, amountPaise: 0, overridden: false },
        {
          cycle: aug,
          livePaise: 13_300_00,
          amountPaise: 11_300_00,
          overridden: true,
        },
        { cycle: sep, livePaise: 0, amountPaise: 0, overridden: false },
      ],
    },
    deposits: [
      deposit("d1", "2026-10-12", 10_000_00, "Diwali bonus"),
      deposit("d2", "2026-10-12", -2_000_00),
      deposit("d3", "2026-10-29", 500_00),
    ],
    running: {
      cycle: cycleRow("2026-10-30", "2026-11-29", 20_000_00, 14_288_00),
      savedSoFarPaise: 5_712_00,
    },
  } as unknown as Pick<GoalView, "goal" | "progress" | "deposits" | "running">;

  it("lists the starting amount, the running cycle, then cycles and money newest first", () => {
    const rows = goalHistory(view);
    expect(
      rows.map((r) => [r.kind, r.title, r.meta, r.amount, r.tone]),
    ).toEqual([
      [
        "starting",
        "Starting amount",
        "Already saved as of 30 May",
        "₹46,600",
        "default",
      ],
      [
        "running",
        "30 Oct – 29 Nov",
        "Counts when the cycle ends",
        "₹5,712 so far",
        "muted",
      ],
      // A cycle ending on a deposit's day sits above it.
      ["cycle", "30 Sep – 29 Oct", "No income", "₹0", "muted"],
      ["deposit", "Added money", "29 Oct", "+₹500", "default"],
      // One day: the newer entry first.
      ["deposit", "Took out", "12 Oct", "−₹2,000", "negative"],
      [
        "deposit",
        "Diwali bonus",
        "12 Oct · Added money",
        "+₹10,000",
        "default",
      ],
      ["cycle", "30 Aug – 29 Sep", "Cycle saved ₹13,300", "₹11,300", "default"],
      ["cycle", "30 Jul – 29 Aug", "Overspent by ₹1,200", "₹0", "muted"],
      ["cycle", "30 May – 29 Jun", "Cycle savings", "₹9,800", "default"],
    ]);
  });

  it("leaves out the running cycle and a zero starting amount", () => {
    const rows = goalHistory({
      ...view,
      goal: { ...goal, startingPaise: 0 } as GoalView["goal"],
      running: null,
      deposits: [],
    });
    expect(rows.map((r) => r.kind)).toEqual([
      "cycle",
      "cycle",
      "cycle",
      "cycle",
    ]);
  });

  it("marks an edited ₹0 as an edit, not muted, and a negative edit in red", () => {
    const rows = goalHistory({
      ...view,
      running: null,
      deposits: [],
      progress: {
        counted: [
          { cycle: may, livePaise: 9_800_00, amountPaise: 0, overridden: true },
          {
            cycle: aug,
            livePaise: 13_300_00,
            amountPaise: -1_000_00,
            overridden: true,
          },
        ],
      } as GoalView["progress"],
    });
    expect(rows.map((r) => [r.amount, r.tone])).toEqual([
      ["₹46,600", "default"],
      ["−₹1,000", "negative"],
      ["₹0", "default"],
    ]);
    expect(historyRowLabel(rows[2])).toBe(
      "30 May – 29 Jun, Edited, Cycle saved ₹9,800, ₹0",
    );
  });

  it("reads the running row with its tag", () => {
    expect(historyRowLabel(goalHistory(view)[1])).toBe(
      "30 Oct – 29 Nov, In progress, Counts when the cycle ends, ₹5,712 so far",
    );
  });
});

describe("cycleRowMeta", () => {
  it("explains what the cycle added", () => {
    expect(cycleRowMeta(50_000_00, 40_000_00, 10_000_00, false)).toBe(
      "Cycle savings",
    );
    expect(cycleRowMeta(50_000_00, 40_000_00, 10_000_00, true)).toBe(
      "Cycle saved ₹10,000",
    );
    expect(cycleRowMeta(50_000_00, 51_200_00, 0, true)).toBe(
      "Overspent by ₹1,200",
    );
    expect(cycleRowMeta(0, 0, 0, false)).toBe("No income");
  });
});

describe("money sheets", () => {
  it("signs amounts", () => {
    expect(signedGoalAmount(10_000_00)).toBe("+₹10,000");
    expect(signedGoalAmount(-2_000_00)).toBe("−₹2,000");
  });

  it("words the cycle amount sheet", () => {
    expect(cycleSheetHint("Emergency fund", 13_300_00)).toBe(
      "Only Emergency fund changes. Your other goals still count ₹13,300.",
    );
    expect(liveAmountLabel(0)).toBe("Use ₹0");
  });

  it("titles the money sheet", () => {
    expect(moneySheetTitle("add", false)).toBe("Add money");
    expect(moneySheetTitle("take", false)).toBe("Take out");
    expect(moneySheetTitle("take", true)).toBe("Edit entry");
    expect(moneySheetSubtitle("add", false, "Trip")).toBe("Trip");
    expect(moneySheetSubtitle("add", true, "Trip")).toBe("Money added · Trip");
    expect(moneySheetSubtitle("take", true, "Trip")).toBe(
      "Money taken out · Trip",
    );
  });

  it("caps a withdrawal at what's saved, giving back the edited entry's amount", () => {
    expect(maxWithdrawalPaise(10_000_00, null)).toBe(10_000_00);
    // Editing a ₹2,000 withdrawal: ₹2,000 more is available.
    expect(maxWithdrawalPaise(10_000_00, { amountPaise: -2_000_00 })).toBe(
      12_000_00,
    );
    // Editing a ₹3,000 deposit into a withdrawal: that deposit no longer counts.
    expect(maxWithdrawalPaise(10_000_00, { amountPaise: 3_000_00 })).toBe(
      7_000_00,
    );
    expect(maxWithdrawalPaise(-500_00, null)).toBe(0);
    expect(withdrawalLimitMessage(7_000_00)).toBe(
      "You can take out up to ₹7,000",
    );
    expect(withdrawalLimitMessage(0)).toBe("Nothing saved to take out yet");
  });

  it("describes the entry being deleted", () => {
    expect(
      deleteEntryDescription(
        { amountPaise: 10_000_00, date: "2026-10-12", note: "Diwali bonus" },
        "Emergency fund",
      ),
    ).toBe(
      "Diwali bonus · ₹10,000 on 12 Oct will be removed from Emergency fund.",
    );
    expect(
      deleteEntryDescription(
        { amountPaise: -2_000_00, date: "2026-10-12", note: null },
        "Emergency fund",
      ),
    ).toBe("₹2,000 taken out on 12 Oct will be removed from Emergency fund.");
  });
});

describe("goal plan lines", () => {
  const active = {
    achievedOn: null,
    progress: { reached: false },
    goal: { targetDate: "2027-06-27" },
    plan: { kind: "per-cycle", perCyclePaise: 7_243_00, cyclesLeft: 7 },
    pace: { cycleCount: 6, averagePaise: 6_852_00 },
  } as const;

  it("says what to save per cycle by the target date, and the average", () => {
    expect(goalPlanLines(active)).toEqual({
      plan: "Save ₹7,243 per cycle to reach it by 27 Jun 2027.",
      pace: "You've saved ₹6,852 a cycle on average.",
    });
  });

  it("says this cycle when only the running one is left", () => {
    expect(
      goalPlanLines({
        ...active,
        plan: { kind: "per-cycle", perCyclePaise: 20_000_00, cyclesLeft: 1 },
      }).plan,
    ).toBe("Save ₹20,000 this cycle to reach it by 27 Jun 2027.");
  });

  it("explains when no cycle ends by the target date", () => {
    expect(
      goalPlanLines({ ...active, plan: { kind: "no-cycles-left" } }).plan,
    ).toBe(
      "No cycle ends by 27 Jun 2027. Move the date to keep saving toward it.",
    );
  });

  it("shows only the average for a goal without a date", () => {
    expect(
      goalPlanLines({ ...active, goal: { targetDate: null }, plan: null }),
    ).toEqual({ plan: null, pace: "You've saved ₹6,852 a cycle on average." });
  });

  it("is neutral with no history or no savings", () => {
    expect(goalPlanLines({ ...active, pace: null }).pace).toBe(
      "Your average shows once a cycle with income ends.",
    );
    expect(
      goalPlanLines({ ...active, pace: { cycleCount: 3, averagePaise: 0 } })
        .pace,
    ).toBe("You haven't saved in your recent cycles.");
  });

  it("shows nothing once the target is reached or the goal is achieved", () => {
    const none = { plan: null, pace: null };
    expect(goalPlanLines({ ...active, progress: { reached: true } })).toEqual(
      none,
    );
    expect(goalPlanLines({ ...active, achievedOn: "2026-11-30" })).toEqual(
      none,
    );
  });
});
