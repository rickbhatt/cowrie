import { SETTING_KEYS } from "@/db/models/settings.models";

import { getActiveLedger } from "./ledgers";
import { getDefaultBudget, setDefaultBudget } from "./settings";
import { setupData } from "./test-utils";

describe("settings repository", () => {
  it("has no default budget until one is set", async () => {
    await setupData();
    expect(getDefaultBudget()).toBeNull();
  });

  it("sets, replaces and clears the default budget", async () => {
    const { raw } = await setupData();
    setDefaultBudget(3_000_000);
    expect(getDefaultBudget()).toBe(3_000_000);
    setDefaultBudget(2_500_000);
    expect(getDefaultBudget()).toBe(2_500_000);
    setDefaultBudget(null);
    expect(getDefaultBudget()).toBeNull();
    expect(
      raw
        .prepare("SELECT count(*) AS n FROM settings WHERE key = ?")
        .get(SETTING_KEYS.defaultBudgetPaise),
    ).toEqual({ n: 0 });
  });

  it("rejects a zero, negative or fractional budget", async () => {
    await setupData();
    expect(() => setDefaultBudget(0)).toThrow(RangeError);
    expect(() => setDefaultBudget(-100)).toThrow(RangeError);
    expect(() => setDefaultBudget(1.5)).toThrow(RangeError);
  });

  it("reads a corrupt value as no budget", async () => {
    const { raw } = await setupData();
    raw
      .prepare("INSERT INTO settings (key, value) VALUES (?, 'abc')")
      .run(SETTING_KEYS.defaultBudgetPaise);
    expect(getDefaultBudget()).toBeNull();
  });
});

describe("active ledger", () => {
  it("is the seeded Personal ledger", async () => {
    const { ledgerId } = await setupData();
    expect(getActiveLedger()).toMatchObject({
      id: ledgerId,
      name: "Personal",
      currency: "INR",
    });
  });
});
