import { changeCycleEnd } from "@/domain/cycles";

import {
  budgetValue,
  categoriesRowCaption,
  cycleCountLabel,
  cycleEndPreview,
  cycleRowCaption,
  incomeBudgetRowCaption,
  repeatValue,
  backupRowCaption,
  backupTimeLabel,
  fileSizeLabel,
  thisCycleLabel,
  versionLabel,
} from "./labels";

describe("settings row values", () => {
  it("says how cycles repeat", () => {
    expect(repeatValue({ kind: "monthly", monthDay: 25 })).toBe("Monthly");
    expect(repeatValue({ kind: "days", days: 45 })).toBe("Every 45 days");
    expect(repeatValue({ kind: "days", days: 1 })).toBe("Every 1 day");
  });

  it("shows a budget, or Not set", () => {
    expect(budgetValue(3_000_000)).toBe("₹30,000");
    expect(budgetValue(12_500_000)).toBe("₹1,25,000");
    expect(budgetValue(null)).toBe("Not set");
  });

  it("labels this cycle with its dates", () => {
    expect(
      thisCycleLabel({ startDate: "2026-10-25", endDate: "2026-11-24" }),
    ).toBe("This cycle · 25 Oct – 24 Nov");
  });

  it("prefixes the version", () => {
    expect(versionLabel("1.0.0")).toBe("v1.0.0");
    expect(versionLabel(undefined)).toBe("");
  });
});

describe("Settings hub captions", () => {
  it("sums up the cycle", () => {
    expect(
      cycleRowCaption(
        { startDate: "2026-10-25", endDate: "2026-11-24" },
        { kind: "monthly", monthDay: 25 },
      ),
    ).toBe("25 Oct – 24 Nov · Repeats monthly");
    expect(cycleRowCaption(undefined, { kind: "days", days: 45 })).toBe(
      "Repeats every 45 days",
    );
    expect(cycleRowCaption(undefined, undefined)).toBe("");
  });

  it("sums up this cycle's income and budget", () => {
    expect(incomeBudgetRowCaption(4_600_000, 3_000_000)).toBe(
      "Income ₹46,000 · Budget ₹30,000",
    );
    expect(incomeBudgetRowCaption(0, null)).toBe("Income ₹0 · No budget");
  });

  it("counts categories and hidden ones", () => {
    expect(categoriesRowCaption(9, 0)).toBe("9 categories");
    expect(categoriesRowCaption(9, 2)).toBe("9 categories · 2 hidden");
    expect(categoriesRowCaption(1, 0)).toBe("1 category");
  });

  it("counts cycles", () => {
    expect(cycleCountLabel(1)).toBe("1 cycle");
    expect(cycleCountLabel(5)).toBe("5 cycles");
  });
});

describe("cycleEndPreview", () => {
  const current = { startDate: "2026-11-14", endDate: "2026-12-13" };

  it("shows a moved end and the next cycle repeating the new range", () => {
    expect(
      cycleEndPreview(changeCycleEnd(current, "2026-11-20", "2026-12-16", 14)),
    ).toEqual({
      thisCycle: "14 Nov – 16 Dec",
      next: "17 Dec – 18 Jan",
      repeat: "Repeats every 33 days",
      note: "Later cycles repeat this range. Past cycles keep their dates.",
    });
  });

  it("keeps a calendar month monthly", () => {
    expect(
      cycleEndPreview(changeCycleEnd(current, "2026-11-20", "2026-12-13", 14)),
    ).toMatchObject({
      thisCycle: "14 Nov – 13 Dec",
      next: "14 Dec – 13 Jan",
      repeat: "Repeats monthly",
    });
  });

  it("starts a new cycle today when the cycle ends early", () => {
    const preview = cycleEndPreview(
      changeCycleEnd(current, "2026-11-21", "2026-11-20", 14),
    );
    expect(preview).toMatchObject({
      thisCycle: "14 Nov – 20 Nov",
      next: "21 Nov – 20 Dec",
      repeat: "Repeats monthly",
    });
    expect(preview.note).toMatch(/new one starts today/);
    expect(preview.note).toMatch(/range from before/);
  });
});

describe("backup labels", () => {
  const now = new Date(2026, 10, 28, 20, 0);

  it("says when a backup was made, relative to today", () => {
    expect(backupTimeLabel(new Date(2026, 10, 28, 9, 5), now)).toBe(
      "Today, 9:05 am",
    );
    expect(backupTimeLabel(new Date(2026, 10, 27, 18, 30), now)).toBe(
      "Yesterday, 6:30 pm",
    );
    expect(backupTimeLabel(new Date(2026, 10, 26, 0, 15), now)).toBe(
      "26 Nov 2026, 12:15 am",
    );
  });

  it("sizes files in B, KB and MB", () => {
    expect(fileSizeLabel(512)).toBe("512 B");
    expect(fileSizeLabel(1536)).toBe("1.5 KB");
    expect(fileSizeLabel(48 * 1024)).toBe("48 KB");
    expect(fileSizeLabel(1.2 * 1024 * 1024)).toBe("1.2 MB");
  });

  it("sums up the backup on the Settings row", () => {
    const state = {
      accountEmail: "me@example.com",
      fileId: "f1",
      lastBackupAt: new Date(2026, 10, 28, 9, 5),
      size: 1024,
      status: "success" as const,
      error: null,
      autoBackup: true,
    };
    expect(backupRowCaption({ ...state, accountEmail: null }, now)).toBe(
      "Back up to Google Drive",
    );
    expect(backupRowCaption(state, now)).toBe("Last backup Today, 9:05 am");
    expect(backupRowCaption({ ...state, status: "running" }, now)).toBe(
      "Backing up…",
    );
    expect(backupRowCaption({ ...state, status: "failed" }, now)).toBe(
      "Last backup failed",
    );
    expect(
      backupRowCaption({ ...state, lastBackupAt: null, status: "idle" }, now),
    ).toBe("Not backed up yet");
  });
});
