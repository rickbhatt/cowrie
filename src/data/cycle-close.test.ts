import { act, renderHook } from "@testing-library/react-native";

import type { ClosedCycleGoal, CycleCloseSummary } from "@/types";

import { listCategories } from "./categories";
import { takeCycleClose } from "./cycle-close";
import { useCycleCloseKeeper } from "./cycle-close-keeper";
import { changeCycleEnd } from "./cycles";
import { addExpense } from "./expenses";
import { addGoal, markGoalAchieved } from "./goals";
import { addIncome } from "./incomes";
import { setLedgerSwitches } from "./ledger-switches";
import { getActiveLedger } from "./ledgers";
import { setCycleCloseNotice } from "./settings";
import { activateOtherLedger, coverCycles, setupData } from "./test-utils";

jest.mock("./today", () => ({ useToday: () => "2026-11-16" }));

/*
 * Calendar-month cycles from the 1st. The first check (on 2 Sep, while 1 Sep – 30 Sep runs)
 * records that nothing has finished yet, so later closes are told about.
 */

const goal = (name: string, today: string) =>
  addGoal(
    { name, icon: "plane", color: "teal", targetPaise: 1_00_000_00 },
    today,
  );

function spend(amountPaise: number, date: string) {
  const [food] = listCategories().map((c) => c.id);
  addExpense({ amountPaise, date, categoryId: food, paymentMethod: "upi" });
}

async function setup() {
  const data = await setupData();
  coverCycles("2026-09-02");
  expect(takeCycleClose("2026-09-02")).toBeNull();
  return data;
}

describe("takeCycleClose", () => {
  it("tells once what a closed cycle saved toward the active goals it counts toward", async () => {
    await setup();
    const phone = goal("Phone", "2026-09-02");
    const bike = goal("Bike", "2026-09-02");
    const done = goal("Done", "2026-09-02");
    markGoalAchieved(done);
    addIncome({ amountPaise: 50_000_00, date: "2026-09-01" });
    spend(41_800_00, "2026-09-10");

    coverCycles("2026-10-01");
    const summary = takeCycleClose("2026-10-01");
    expect(summary?.savedPaise).toBe(8_200_00);
    expect(summary?.goals.map((g) => g.id)).toEqual([phone, bike]);
    expect(takeCycleClose("2026-10-01")).toBeNull();
    expect(takeCycleClose("2026-10-20")).toBeNull();
  });

  it("follows the Personal ledger whichever ledger is active", async () => {
    const { raw } = await setup();
    const phone = goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 50_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    activateOtherLedger(raw);

    const summary = takeCycleClose("2026-10-01");
    expect(summary?.savedPaise).toBe(50_000_00);
    expect(summary?.goals.map((g) => g.id)).toEqual([phone]);
  });

  it("leaves out goals created after the cycle closed", async () => {
    await setup();
    addIncome({ amountPaise: 50_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    goal("Later", "2026-10-01");
    expect(takeCycleClose("2026-10-01")).toBeNull();
  });

  it("tells nothing with no income, nothing saved, or no goals, but still moves on", async () => {
    await setup();
    coverCycles("2026-10-01");
    expect(takeCycleClose("2026-10-01")).toBeNull(); // no goals, no income

    goal("Phone", "2026-10-01");
    coverCycles("2026-11-01");
    expect(takeCycleClose("2026-11-01")).toBeNull(); // October had no income

    addIncome({ amountPaise: 10_000_00, date: "2026-11-01" });
    spend(12_000_00, "2026-11-02");
    coverCycles("2026-12-01");
    expect(takeCycleClose("2026-12-01")).toBeNull(); // November was overspent

    // Money added to November later doesn't bring it back up.
    addIncome({ amountPaise: 50_000_00, date: "2026-11-03" });
    expect(takeCycleClose("2026-12-01")).toBeNull();
  });

  it("tells only about the latest cycle when several closed while the app was away", async () => {
    await setup();
    goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    addIncome({ amountPaise: 20_000_00, date: "2026-10-01" });
    coverCycles("2026-11-05");
    expect(takeCycleClose("2026-11-05")?.savedPaise).toBe(20_000_00);
    expect(takeCycleClose("2026-11-05")).toBeNull();
  });

  it("tells nothing while turned off, and doesn't catch up when turned back on", async () => {
    await setup();
    goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    setCycleCloseNotice(false);
    coverCycles("2026-10-01");
    expect(takeCycleClose("2026-10-01")).toBeNull();

    setCycleCloseNotice(true);
    expect(takeCycleClose("2026-10-01")).toBeNull();
    addIncome({ amountPaise: 10_000_00, date: "2026-10-01" });
    coverCycles("2026-11-01");
    expect(takeCycleClose("2026-11-01")?.savedPaise).toBe(10_000_00);
  });

  it.each(["usesCycles", "tracksIncome"] as const)(
    "tells nothing about a cycle that finished with %s off, also once it's back on",
    async (name) => {
      await setup();
      const personal = getActiveLedger().id;
      goal("Phone", "2026-09-02");
      addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
      addIncome({ amountPaise: 20_000_00, date: "2026-10-01" });
      setLedgerSwitches(personal, { [name]: false }, "2026-09-20");
      coverCycles("2026-10-01");
      // Back on before the app checked: still not told.
      setLedgerSwitches(personal, { [name]: true }, "2026-10-01");
      expect(takeCycleClose("2026-10-01")).toBeNull();

      coverCycles("2026-11-01");
      expect(takeCycleClose("2026-11-01")?.savedPaise).toBe(20_000_00);
    },
  );

  it("still tells about a cycle that finished before the switch went off", async () => {
    await setup();
    goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    setLedgerSwitches(
      getActiveLedger().id,
      { tracksIncome: false },
      "2026-10-01",
    );
    expect(takeCycleClose("2026-10-01")?.savedPaise).toBe(10_000_00);
  });

  it("ignores another ledger's switches", async () => {
    const { raw } = await setup();
    goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    setLedgerSwitches(
      activateOtherLedger(raw),
      { usesCycles: false, tracksIncome: false },
      "2026-09-20",
    );
    expect(takeCycleClose("2026-10-01")?.savedPaise).toBe(10_000_00);
  });

  it("doesn't tell about cycles that finished before the first check", async () => {
    await setupData();
    coverCycles("2026-09-02");
    goal("Phone", "2026-09-02");
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    expect(takeCycleClose("2026-10-01")).toBeNull();
    expect(takeCycleClose("2026-10-01")).toBeNull();
  });
});

describe("useCycleCloseKeeper", () => {
  it("tells when the running cycle is ended early", async () => {
    await setupData();
    coverCycles("2026-11-02");
    const phone = goal("Phone", "2026-11-02");
    addIncome({ amountPaise: 30_000_00, date: "2026-11-01" });
    spend(5_000_00, "2026-11-03");
    const told: CycleCloseSummary<ClosedCycleGoal>[] = [];

    // Today is 16 Nov (mocked): the first check records that nothing has finished.
    await renderHook(() => useCycleCloseKeeper((s) => told.push(s)));
    expect(told).toEqual([]);

    await act(async () => {
      changeCycleEnd("2026-11-15", "2026-11-16");
    });
    expect(told).toHaveLength(1);
    expect(told[0].savedPaise).toBe(25_000_00);
    expect(told[0].goals.map((g) => g.id)).toEqual([phone]);
  });
});
