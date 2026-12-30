import type { CycleRow, Ledger, LedgerOverview } from "@/types";

import {
  budgetCaption,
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
    expect(deleteLedgerDescription("Flat 4B", true)).toBe(
      "Flat 4B, its cycles and every expense in it are deleted. Your other ledgers stay as they are.",
    );
    expect(deleteLedgerDescription("Goa trip", false)).toBe(
      "Goa trip and every expense in it are deleted. Your other ledgers stay as they are.",
    );
  });
});
