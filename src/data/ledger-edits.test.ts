import { listCategories as listCategoriesOf } from "@/db/queries/categories.queries";
import { setSetting } from "@/db/mutations/settings.mutations";
import { getLedger } from "@/db/queries/ledgers.queries";
import { DEFAULT_CATEGORIES } from "@/db/seed";
import type { LedgerInput } from "@/types";

import { ensureCycles, getPeriod, startFirstCycle } from "./cycles";
import { getDatabase } from "./database";
import { NotFoundError } from "./errors";
import {
  createLedger,
  deleteLedger,
  setActiveLedger,
  updateLedger,
} from "./ledger-edits";
import { listLedgers } from "./ledger-list";
import { getActiveLedger } from "./ledgers";
import { setupData } from "./test-utils";

const TODAY = "2026-12-05";

const trip = (changes: Partial<LedgerInput> = {}): LedgerInput => ({
  name: "Goa trip",
  icon: "plane",
  color: "blue",
  usesCycles: false,
  tracksIncome: false,
  tracksBudget: true,
  startDate: "2026-12-03",
  endDate: "2026-12-09",
  budgetPaise: 60_000_00,
  ...changes,
});

const flat = (changes: Partial<LedgerInput> = {}) =>
  trip({
    name: "Flat 4B",
    icon: "home",
    usesCycles: true,
    startDate: "2026-11-30",
    endDate: "2026-12-29",
    budgetPaise: 45_000_00,
    ...changes,
  });

/** A fresh database with Personal on 14 Nov – 13 Dec. */
async function setup() {
  const data = await setupData();
  startFirstCycle({ startDate: "2026-11-14", endDate: "2026-12-13" }, TODAY);
  return data;
}

const names = (today = TODAY) => listLedgers(today).map((l) => l.ledger.name);
const overview = (id: string, today = TODAY) =>
  listLedgers(today).find((l) => l.ledger.id === id);

describe("createLedger", () => {
  it("makes an own ledger with its period, budget and default categories", async () => {
    const { userId, ledgerId } = await setup();
    const id = createLedger(trip({ name: "  Goa trip " }), TODAY);

    expect(getLedger(getDatabase(), id)).toMatchObject({
      name: "Goa trip",
      ownerId: userId,
      isPersonal: false,
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      icon: "plane",
      color: "blue",
    });
    expect(getPeriod(id)).toMatchObject({
      startDate: "2026-12-03",
      endDate: "2026-12-09",
      budgetPaise: 60_000_00,
    });
    expect(listCategoriesOf(getDatabase(), id).map((c) => c.name)).toEqual(
      DEFAULT_CATEGORIES.map((c) => c.name),
    );
    // The tabs stay on the ledger they were on.
    expect(getActiveLedger().id).toBe(ledgerId);
  });

  it("takes a period with no end, or one that hasn't started", async () => {
    await setup();
    expect(
      getPeriod(createLedger(trip({ endDate: null }), TODAY))?.endDate,
    ).toBeNull();
    const later = trip({ startDate: "2027-01-03", endDate: "2027-01-09" });
    expect(getPeriod(createLedger(later, TODAY))?.startDate).toBe("2027-01-03");
  });

  it("repeats the first cycle with Cycles on", async () => {
    await setup();
    const id = createLedger(flat(), TODAY);
    ensureCycles("2027-01-10");
    // 30 Nov – 29 Dec is a calendar month from the 30th.
    expect(getPeriod(id)).toMatchObject({
      startDate: "2026-12-30",
      endDate: "2027-01-29",
    });
  });

  it("refuses a blank name and dates that don't work, and saves nothing", async () => {
    await setup();
    for (const input of [
      trip({ name: "  " }),
      trip({ endDate: "2026-12-02" }),
      trip({ budgetPaise: 0 }),
      flat({ endDate: null }),
      flat({ endDate: "2026-12-04" }),
      flat({ startDate: "2026-12-06" }),
    ]) {
      expect(() => createLedger(input, TODAY)).toThrow(RangeError);
    }
    expect(names()).toEqual(["Personal"]);
  });
});

describe("listLedgers", () => {
  it("puts Personal first and ended ledgers last", async () => {
    await setup();
    createLedger(
      trip({ name: "Diwali", startDate: "2026-11-01", endDate: "2026-11-30" }),
      TODAY,
    );
    createLedger(flat(), TODAY);
    expect(names()).toEqual(["Personal", "Flat 4B", "Diwali"]);
    expect(listLedgers(TODAY).map((l) => l.hasEnded)).toEqual([
      false,
      false,
      true,
    ]);
    expect(listLedgers(TODAY).map((l) => l.isActive)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("keeps the cycles of every own ledger current, not only the active one's", async () => {
    await setup();
    const id = createLedger(flat(), TODAY);
    ensureCycles("2027-01-10");
    for (const { period } of listLedgers("2027-01-10")) {
      expect(period?.endDate && period.endDate >= "2027-01-10").toBe(true);
    }
    expect(overview(id, "2027-01-10")?.period?.startDate).toBe("2026-12-30");
  });
});

describe("updateLedger", () => {
  it("changes the look, switches, end and budget together", async () => {
    await setup();
    const id = createLedger(trip(), TODAY);
    updateLedger(
      id,
      {
        name: "Goa",
        color: "teal",
        tracksIncome: true,
        period: { endDate: "2026-12-12", budgetPaise: null },
      },
      TODAY,
    );
    expect(overview(id)).toMatchObject({
      ledger: {
        name: "Goa",
        color: "teal",
        icon: "plane",
        tracksIncome: true,
        tracksBudget: true,
      },
      period: { endDate: "2026-12-12", budgetPaise: null },
    });
  });

  it("turns Cycles off and moves the new period's end in one save", async () => {
    await setup();
    const id = createLedger(flat(), TODAY);
    updateLedger(
      id,
      {
        usesCycles: false,
        period: { endDate: null, budgetPaise: 45_000_00 },
      },
      TODAY,
    );
    expect(overview(id)).toMatchObject({
      ledger: { usesCycles: false },
      period: { startDate: "2026-11-30", endDate: null },
    });
  });

  it("reopens an ended ledger by moving its end", async () => {
    await setup();
    const id = createLedger(trip(), TODAY);
    expect(overview(id, "2026-12-20")?.hasEnded).toBe(true);
    updateLedger(
      id,
      { period: { endDate: "2026-12-25", budgetPaise: null } },
      "2026-12-20",
    );
    expect(overview(id, "2026-12-20")?.hasEnded).toBe(false);
  });

  it("saves nothing when one part is refused", async () => {
    await setup();
    const id = createLedger(trip(), TODAY);
    expect(() =>
      updateLedger(
        id,
        { name: "New", period: { endDate: "2026-12-01", budgetPaise: null } },
        TODAY,
      ),
    ).toThrow(RangeError);
    expect(overview(id)?.ledger.name).toBe("Goa trip");
  });

  it("renames Personal and leaves someone else's ledger alone", async () => {
    const { raw, ledgerId } = await setup();
    updateLedger(ledgerId, { name: "Mine" }, TODAY);
    expect(getActiveLedger().name).toBe("Mine");

    const id = createLedger(trip(), TODAY);
    raw.exec(
      "INSERT INTO users (id, name, created_at, updated_at) VALUES ('priya', 'Priya', 0, 0)",
    );
    raw.exec(`UPDATE ledgers SET owner_id = 'priya' WHERE id = '${id}'`);
    expect(() => updateLedger(id, { name: "Hers" }, TODAY)).toThrow(/owner/);
    expect(() => deleteLedger(id)).toThrow(/owner/);
  });
});

describe("setActiveLedger", () => {
  it("switches the ledger entries go to, and back", async () => {
    const { ledgerId } = await setup();
    const id = createLedger(trip(), TODAY);
    setActiveLedger(id, TODAY);
    expect(getActiveLedger().id).toBe(id);
    expect(overview(id)?.isActive).toBe(true);
    expect(overview(ledgerId)?.isActive).toBe(false);
    setActiveLedger(ledgerId, TODAY);
    expect(getActiveLedger().id).toBe(ledgerId);
  });

  it("adds the cycles the ledger is missing", async () => {
    await setup();
    const id = createLedger(flat(), TODAY);
    expect(overview(id, "2027-01-10")?.period).toBeUndefined();
    setActiveLedger(id, "2027-01-10");
    expect(overview(id, "2027-01-10")?.period).toMatchObject({
      startDate: "2026-12-30",
      endDate: "2027-01-29",
    });
  });

  it("refuses a ledger that's gone or isn't the user's", async () => {
    const { ledgerId, raw } = await setup();
    const id = createLedger(trip(), TODAY);
    deleteLedger(id);
    expect(() => setActiveLedger(id, TODAY)).toThrow(NotFoundError);
    const other = createLedger(trip(), TODAY);
    raw.exec(`DELETE FROM ledger_members WHERE ledger_id = '${other}'`);
    expect(() => setActiveLedger(other, TODAY)).toThrow(NotFoundError);
    expect(getActiveLedger().id).toBe(ledgerId);
  });
});

describe("deleteLedger", () => {
  it("soft-deletes the ledger and takes it off the list", async () => {
    await setup();
    const id = createLedger(trip(), TODAY);
    deleteLedger(id);
    expect(names()).toEqual(["Personal"]);
    expect(getLedger(getDatabase(), id)?.deletedAt).toBeInstanceOf(Date);
    expect(() => deleteLedger(id)).toThrow(NotFoundError);
  });

  it("switches to Personal when the active ledger goes", async () => {
    const { ledgerId } = await setup();
    const id = createLedger(trip(), TODAY);
    setSetting(getDatabase(), "active_ledger_id", id);
    expect(getActiveLedger().id).toBe(id);
    deleteLedger(id);
    expect(getActiveLedger().id).toBe(ledgerId);
  });

  it("never deletes Personal", async () => {
    const { ledgerId } = await setup();
    expect(() => deleteLedger(ledgerId)).toThrow(/Personal/);
    expect(names()).toEqual(["Personal"]);
  });
});
