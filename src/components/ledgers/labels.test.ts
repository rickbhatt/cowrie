import type { CycleRow, Ledger, LedgerOverview, LedgerPerson } from "@/types";

import {
  budgetCaption,
  inviteCaption,
  inviteRowCaption,
  leaveLedgerDescription,
  memberCaption,
  memberJoinedMessage,
  ownedByCaption,
  peopleLabel,
  periodEndCaption,
  previewCaption,
  removedFromLedgerDescription,
  removeMemberDescription,
  trackedRows,
  cyclesOnCaption,
  deleteLedgerDescription,
  incomeCaption,
  ledgerRowCaption,
  ledgersRowCaption,
  ledgerSwitchCaption,
  ledgerTargetCaption,
  periodNote,
  tracksLabel,
  turnOffCyclesDescription,
} from "./labels";

const TODAY = "2026-12-05";

function person(name: string, rest: Partial<LedgerPerson> = {}): LedgerPerson {
  return {
    userId: name,
    name,
    isYou: false,
    isOwner: false,
    joinedAt: new Date(2026, 11, 2, 12),
    ...rest,
  };
}

function make(
  ledger: Partial<Ledger> = {},
  period: Partial<CycleRow> | null = {},
  rest: Partial<LedgerOverview> = {},
): LedgerOverview {
  return {
    ledger: {
      name: "Flat 4B",
      isPersonal: false,
      usesCycles: true,
      tracksIncome: false,
      tracksBudget: true,
      cycleStartDay: 30,
      ...ledger,
    } as Ledger,
    period:
      period === null
        ? undefined
        : ({
            startDate: "2026-11-30",
            endDate: "2026-12-29",
            budgetPaise: null,
            ...period,
          } as CycleRow),
    isOwner: true,
    members: [person("Asha Rao", { isYou: true, isOwner: true })],
    isActive: false,
    hasEnded: false,
    takesEntries: true,
    incomePaise: 0,
    ...rest,
  };
}

const personal = make(
  { name: "Personal", isPersonal: true, tracksIncome: true },
  {},
  { isActive: true },
);
const trip = (period: Partial<CycleRow> = {}, rest = {}) =>
  make(
    { name: "Goa trip", usesCycles: false },
    { startDate: "2026-12-03", endDate: "2026-12-09", ...period },
    rest,
  );

describe("list captions", () => {
  it("sums up the ledgers on Manage", () => {
    expect(ledgersRowCaption([personal])).toBe("Personal · Only you");
    expect(ledgersRowCaption([personal, make()])).toBe(
      "2 ledgers · Personal active",
    );
  });

  it("says where a ledger lives, its dates and what it tracks", () => {
    expect(ledgerRowCaption(personal)).toBe(
      "Only on this phone · Cycles, income, budget",
    );
    expect(ledgerRowCaption(make())).toBe("Not shared · Cycles, budget");
    expect(ledgerRowCaption(trip())).toBe(
      "Not shared · 3 Dec – 9 Dec · Budget",
    );
    expect(ledgerRowCaption(trip({ endDate: null }))).toBe(
      "Not shared · From 3 Dec · Budget",
    );
    expect(ledgerRowCaption(trip({}, { hasEnded: true }))).toBe(
      "Ended 9 Dec · Not shared",
    );
  });

  it("says when a period ends in Add to", () => {
    expect(ledgerTargetCaption(make())).toBe("Only you");
    expect(ledgerTargetCaption(trip())).toBe("Only you · ends 9 Dec");
    expect(ledgerTargetCaption(trip({ endDate: null }))).toBe("Only you");
    expect(ledgerTargetCaption(trip({}, { hasEnded: true }))).toBe(
      "Only you · ended 9 Dec",
    );
  });

  it("says a ledger's dates in the switcher", () => {
    expect(ledgerSwitchCaption(make())).toBe("Only you · 30 Nov – 29 Dec");
    expect(ledgerSwitchCaption(trip({ endDate: null }))).toBe(
      "Only you · From 3 Dec",
    );
    expect(ledgerSwitchCaption(trip({}, { hasEnded: true }))).toBe(
      "Ended 9 Dec · only you",
    );
    expect(ledgerSwitchCaption(make({}, null))).toBe("Only you");
  });

  it("names nothing when everything is off", () => {
    expect(
      tracksLabel({
        usesCycles: false,
        tracksIncome: false,
        tracksBudget: false,
      }),
    ).toBeNull();
  });
});

describe("switch captions", () => {
  it("describes the running cycle, or how a period would repeat", () => {
    expect(cyclesOnCaption(make(), TODAY)).toBe(
      "Repeats monthly · now 30 Nov – 29 Dec",
    );
    expect(cyclesOnCaption(trip(), TODAY)).toBe(
      "Repeats every 7 days · from 3 Dec – 9 Dec",
    );
    expect(cyclesOnCaption(trip({ endDate: null }), TODAY)).toBe(
      "Repeats monthly · from 3 Dec – 2 Jan",
    );
    expect(cyclesOnCaption(make({}, null), TODAY)).toMatch(/^Each cycle/);
    expect(cyclesOnCaption(trip({ startDate: "2026-12-06" }), TODAY)).toMatch(
      /^Each cycle/,
    );
  });

  it("shows this cycle's income and budget only while they're tracked", () => {
    const on = { usesCycles: true, tracksIncome: true, tracksBudget: true };
    const rich = make(
      {},
      { budgetPaise: 45_000_00 },
      { incomePaise: 48_000_00 },
    );
    expect(incomeCaption(rich, on)).toBe("₹48,000 this cycle");
    expect(incomeCaption(rich, { ...on, usesCycles: false })).toBe(
      "₹48,000 so far",
    );
    expect(incomeCaption(rich, { ...on, tracksIncome: false })).toMatch(
      /^Compare/,
    );
    expect(incomeCaption(null, on)).toMatch(/^Compare/);
    expect(budgetCaption(rich, on)).toBe("₹45,000 this cycle · a soft ceiling");
    expect(budgetCaption(make(), on)).toBe("No budget this cycle");
    expect(budgetCaption(rich, { ...on, usesCycles: false })).toMatch(
      /^A soft ceiling/,
    );
  });
});

describe("notes and dialogs", () => {
  it("explains the end date", () => {
    expect(periodNote("Goa trip", "2026-12-09", TODAY)).toMatch(
      /^Goa trip ends on its own after 9 Dec\./,
    );
    expect(periodNote("Goa trip", "2026-12-04", TODAY)).toMatch(
      /^Goa trip ended on 4 Dec\./,
    );
    expect(periodNote(" ", null, TODAY)).toMatch(
      /^Without an end date, this ledger stays open\./,
    );
  });

  it("says what's lost and what isn't", () => {
    expect(
      turnOffCyclesDescription("Flat 4B", {
        startDate: "2026-11-30",
        endDate: "2026-12-29",
      }),
    ).toBe(
      "Flat 4B stops repeating. This cycle, 30 Nov – 29 Dec, becomes its only period. Nothing is deleted.",
    );
    expect(deleteLedgerDescription("Flat 4B", true, 3)).toBe(
      "Flat 4B, its cycles and every expense in it are deleted for all 3 people. Your other ledgers stay as they are.",
    );
    expect(deleteLedgerDescription("Goa trip", false, 1)).toBe(
      "Goa trip and every expense in it are deleted. Your other ledgers stay as they are.",
    );
  });
});

describe("shared ledgers", () => {
  const you = person("Asha Rao", { isYou: true });
  const priya = person("Priya Sharma", { isOwner: true });
  const rohan = person("Rohan");
  const mine = [
    person("Asha Rao", { isYou: true, isOwner: true }),
    rohan,
    person("Priya Sharma"),
  ];
  const theirs = trip({}, { isOwner: false, members: [priya, you, rohan] });

  it("says who's in it, by name up to three", () => {
    expect(peopleLabel(mine)).toBe("You, Rohan, Priya");
    expect(peopleLabel([priya, you, rohan])).toBe("You, Priya, Rohan");
    expect(peopleLabel([...mine, person("Dev")])).toBe("4 people");
  });

  it("says whose it is on the rows", () => {
    const shared = make({}, {}, { members: mine });
    expect(ledgerRowCaption(shared)).toBe("Shared · 3 people · Cycles, budget");
    expect(ledgerRowCaption(theirs)).toBe(
      "Shared by Priya · 3 Dec – 9 Dec · Budget",
    );
    expect(ledgerSwitchCaption(shared)).toBe(
      "You, Rohan, Priya · 30 Nov – 29 Dec",
    );
    expect(ledgerSwitchCaption({ ...theirs, hasEnded: true })).toBe(
      "Ended 9 Dec · You, Priya, Rohan",
    );
    expect(ledgerTargetCaption(theirs)).toBe("You, Priya, Rohan · ends 9 Dec");
  });

  it("describes members and invites", () => {
    expect(memberCaption(priya)).toBe("Owner");
    expect(memberCaption(rohan)).toBe("Joined 2 Dec");
    expect(inviteRowCaption(3)).toBe("3 of 6 people");
    expect(inviteRowCaption(6)).toBe("Full: 6 of 6 people");
    const expiresAt = new Date(2026, 11, 13, 9);
    const invite = { code: "K7M4QX", expiresAt };
    expect(inviteCaption(invite, 3)).toBe("Works until 13 Dec · 3 spots left");
    expect(inviteCaption(invite, 5)).toMatch(/ 1 spot left$/);
    expect(inviteCaption(invite, 6)).toMatch(/ No spots left$/);
    expect(previewCaption(3, theirs.period!)).toBe("3 people · 3 Dec – 9 Dec");
    expect(previewCaption(1, null)).toBe("1 person");
  });

  it("uses first names where someone comes or goes", () => {
    expect(memberJoinedMessage("Priya Sharma", "Flat 4B")).toBe(
      "Priya joined Flat 4B",
    );
    expect(removeMemberDescription("Rohan Das", "Flat 4B")).toBe(
      "Rohan loses access to Flat 4B. The expenses Rohan added stay in it.",
    );
    expect(leaveLedgerDescription(theirs)).toBe(
      "Goa trip leaves this phone. The expenses you added stay for the others. To come back, ask Priya for a new invite.",
    );
    expect(removedFromLedgerDescription("Priya Sharma", "Goa trip")).toMatch(
      /^Priya removed you from Goa trip,/,
    );
    expect(ownedByCaption(theirs.members)).toBe(
      "Owned by Priya · you joined 2 Dec",
    );
  });

  it("shows a member what it tracks", () => {
    expect(trackedRows(theirs, TODAY)).toEqual([
      { title: "Cycles", caption: "One period", value: "Off" },
      { title: "Dates", caption: "Ends in 4 days", value: "3 Dec – 9 Dec" },
      { title: "Income", caption: "Not tracked", value: "Off" },
      { title: "Budget", caption: "No budget set", value: "On" },
    ]);
    const flat = make({ tracksIncome: true }, { budgetPaise: 45_000_00 });
    expect(trackedRows(flat, TODAY).map((row) => row.caption)).toEqual([
      "Repeats monthly · now 30 Nov – 29 Dec",
      expect.stringMatching(/^Compare/),
      "₹45,000 this cycle",
    ]);
    expect(periodEndCaption(null, TODAY)).toBe("No end date");
    expect(periodEndCaption(TODAY, TODAY)).toBe("Ends today");
    expect(periodEndCaption("2026-12-06", TODAY)).toBe("Ends in 1 day");
    expect(periodEndCaption("2026-12-01", TODAY)).toBe("Ended 1 Dec");
  });
});
