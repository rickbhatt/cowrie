import { SETTING_KEYS } from "@/db/models/settings.models";
import { toCalendarDate } from "@/domain/dates";

import { listCategories } from "./categories";
import { addExpense, deleteExpense } from "./expenses";
import { addIncome } from "./incomes";
import {
  getReviewPromptState,
  recordReviewPromptAsked,
  resetReviewPrompt,
  takeSavedCycleMoment,
} from "./review-prompt";
import { coverCycles, setupData } from "./test-utils";

function spend(amountPaise: number, date: string): string {
  const [food] = listCategories().map((c) => c.id);
  return addExpense({
    amountPaise,
    date,
    categoryId: food,
    paymentMethod: "upi",
  });
}

describe("review prompt state", () => {
  it("starts with no asks, the seed day as first launch and no expenses", async () => {
    await setupData();
    expect(getReviewPromptState()).toEqual({
      firstLaunch: toCalendarDate(),
      expenseCount: 0,
      lastAskedOn: null,
      askCount: 0,
    });
  });

  it("counts live expenses only", async () => {
    await setupData();
    coverCycles("2026-09-02");
    spend(100_00, "2026-09-01");
    const gone = spend(200_00, "2026-09-01");
    deleteExpense(gone);
    expect(getReviewPromptState().expenseCount).toBe(1);
  });

  it("records each ask and resets", async () => {
    const { raw } = await setupData();
    recordReviewPromptAsked("2026-11-01");
    recordReviewPromptAsked("2026-12-05");
    expect(getReviewPromptState()).toMatchObject({
      lastAskedOn: "2026-12-05",
      askCount: 2,
    });
    resetReviewPrompt();
    expect(getReviewPromptState()).toMatchObject({
      lastAskedOn: null,
      askCount: 0,
    });
    expect(
      raw
        .prepare("SELECT count(*) AS n FROM settings WHERE key LIKE ?")
        .get("review_prompt%"),
    ).toEqual({ n: 0 });
  });

  it("reads corrupt values as never asked", async () => {
    const { raw } = await setupData();
    const insert = raw.prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?)",
    );
    insert.run(SETTING_KEYS.reviewPromptLastAt, "soon");
    insert.run(SETTING_KEYS.reviewPromptCount, "-2");
    expect(getReviewPromptState()).toMatchObject({
      lastAskedOn: null,
      askCount: 0,
    });
  });
});

describe("takeSavedCycleMoment", () => {
  /** Calendar-month cycles from the 1st; the first check records that nothing finished. */
  async function setup() {
    await setupData();
    coverCycles("2026-09-02");
    expect(takeSavedCycleMoment("2026-09-02")).toBe(false);
  }

  it("is a moment once, on the first check after a cycle closed with savings", async () => {
    await setup();
    addIncome({ amountPaise: 50_000_00, date: "2026-09-01" });
    spend(40_000_00, "2026-09-10");
    coverCycles("2026-10-01");
    expect(takeSavedCycleMoment("2026-10-01")).toBe(true);
    expect(takeSavedCycleMoment("2026-10-01")).toBe(false);
    expect(takeSavedCycleMoment("2026-10-20")).toBe(false);
  });

  it("isn't a moment when the cycle saved nothing", async () => {
    await setup();
    addIncome({ amountPaise: 10_000_00, date: "2026-09-01" });
    spend(10_000_00, "2026-09-10");
    coverCycles("2026-10-01");
    expect(takeSavedCycleMoment("2026-10-01")).toBe(false);
  });

  it("only records on the very first check", async () => {
    await setupData();
    coverCycles("2026-09-02");
    addIncome({ amountPaise: 50_000_00, date: "2026-09-01" });
    coverCycles("2026-10-01");
    expect(takeSavedCycleMoment("2026-10-01")).toBe(false);
    expect(takeSavedCycleMoment("2026-10-02")).toBe(false);
  });
});
