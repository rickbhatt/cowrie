import { SETTING_KEYS } from "@/db/models/settings.models";
import type { ThemePreference } from "@/types";

import { getActiveLedger } from "./ledgers";
import { seedFlags } from "@/db/seed";

import {
  effectiveThemePreference,
  getDarkModeEnabled,
  getDeclinedUpdateVersion,
  getDefaultBudget,
  getGoalsInfoSeen,
  getSeenAnnouncements,
  getThemePreference,
  markAnnouncementsSeen,
  markGoalsInfoSeen,
  resetSeenAnnouncements,
  setDeclinedUpdateVersion,
  setDefaultBudget,
  setThemePreference,
} from "./settings";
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

describe("theme preference", () => {
  it("follows the system until set", async () => {
    await setupData();
    expect(getThemePreference()).toBe("system");
  });

  it("sets an override, and System removes it", async () => {
    const { raw } = await setupData();
    setThemePreference("dark");
    expect(getThemePreference()).toBe("dark");
    setThemePreference("light");
    expect(getThemePreference()).toBe("light");
    setThemePreference("system");
    expect(getThemePreference()).toBe("system");
    expect(
      raw
        .prepare("SELECT count(*) AS n FROM settings WHERE key = ?")
        .get(SETTING_KEYS.themePreference),
    ).toEqual({ n: 0 });
  });

  it("rejects an unknown value and reads a corrupt one as System", async () => {
    const { raw } = await setupData();
    expect(() => setThemePreference("sepia" as ThemePreference)).toThrow(
      RangeError,
    );
    raw
      .prepare("INSERT INTO settings (key, value) VALUES (?, 'sepia')")
      .run(SETTING_KEYS.themePreference);
    expect(getThemePreference()).toBe("system");
  });
});

describe("dark mode flag", () => {
  it("is seeded off, and a saved value is kept", async () => {
    const { db, raw } = await setupData();
    seedFlags(db);
    expect(getDarkModeEnabled()).toBe(false);
    raw.exec("UPDATE settings SET value = 'true' WHERE key = 'dark_mode'");
    seedFlags(db);
    expect(getDarkModeEnabled()).toBe(true);
  });

  it("keeps the theme light while off", () => {
    expect(effectiveThemePreference("dark", false)).toBe("light");
    expect(effectiveThemePreference("system", false)).toBe("light");
    expect(effectiveThemePreference("dark", true)).toBe("dark");
    expect(effectiveThemePreference("system", true)).toBe("system");
  });
});

describe("goals info", () => {
  it("is unseen until marked, and stays seen", async () => {
    await setupData();
    expect(getGoalsInfoSeen()).toBe(false);
    markGoalsInfoSeen();
    expect(getGoalsInfoSeen()).toBe(true);
    markGoalsInfoSeen();
    expect(getGoalsInfoSeen()).toBe(true);
  });
});

describe("declined update version", () => {
  it("is none until set, then the latest one turned down", async () => {
    await setupData();
    expect(getDeclinedUpdateVersion()).toBeNull();
    setDeclinedUpdateVersion("12");
    expect(getDeclinedUpdateVersion()).toBe("12");
    setDeclinedUpdateVersion("13");
    expect(getDeclinedUpdateVersion()).toBe("13");
  });
});

describe("seen announcements", () => {
  it("starts empty and adds ids without repeating them", async () => {
    await setupData();
    expect(getSeenAnnouncements()).toEqual([]);
    markAnnouncementsSeen(["help-and-tips"]);
    markAnnouncementsSeen(["help-and-tips", "budgets"]);
    expect(getSeenAnnouncements()).toEqual(["help-and-tips", "budgets"]);
  });

  it("forgets them all on reset", async () => {
    await setupData();
    markAnnouncementsSeen(["help-and-tips"]);
    resetSeenAnnouncements();
    expect(getSeenAnnouncements()).toEqual([]);
  });

  it("treats a damaged value as none seen", async () => {
    const { raw } = await setupData();
    raw
      .prepare("INSERT INTO settings (key, value) VALUES (?, 'oops')")
      .run(SETTING_KEYS.announcementsSeen);
    expect(getSeenAnnouncements()).toEqual([]);
    markAnnouncementsSeen(["help-and-tips"]);
    expect(getSeenAnnouncements()).toEqual(["help-and-tips"]);
  });
});
