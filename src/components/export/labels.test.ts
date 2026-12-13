import { buildCycleReport } from "@/domain/report";
import type { ReportCycle, ReportHtmlCategory, ReportHtmlData } from "@/types";

import { exportContents, exportCycleCaption, pdfPagesLabel } from "./labels";

const CYCLE: ReportCycle = {
  startDate: "2026-10-30",
  endDate: "2026-11-29",
  budgetPaise: 4_500_000,
};
const FOOD: ReportHtmlCategory = { name: "Food & Dining", color: "orange" };

let seq = 0;

const expense = (rupees: number, date: string) => {
  seq += 1;
  return {
    id: `e${seq}`,
    amountPaise: rupees * 100,
    date,
    categoryId: FOOD.name,
    category: FOOD,
    note: null,
    paymentMethod: "upi" as const,
    createdAt: new Date(seq * 1000),
  };
};

const income = (rupees: number, date: string) => {
  seq += 1;
  return {
    id: `i${seq}`,
    amountPaise: rupees * 100,
    date,
    note: null,
    createdAt: new Date(seq * 1000),
  };
};

function reportOf({
  cycle = CYCLE,
  expenses = [],
  incomes = [],
}: {
  cycle?: ReportCycle;
  expenses?: ReturnType<typeof expense>[];
  incomes?: ReturnType<typeof income>[];
}): ReportHtmlData {
  const report = buildCycleReport({ cycle, today: "2026-11-20", expenses, incomes });
  return {
    ...report,
    categories: report.categories.map((share) => ({ ...share, category: FOOD })),
  };
}

describe("exportCycleCaption", () => {
  it("says how long a running cycle has left, and when one is finished", () => {
    expect(exportCycleCaption("running", 9)).toBe("Running · 9 days left");
    expect(exportCycleCaption("running", 1)).toBe("Running · Last day");
    expect(exportCycleCaption("finished", 0)).toBe("Finished");
  });
});

describe("pdfPagesLabel", () => {
  it("counts the A4 pages", () => {
    expect(pdfPagesLabel(3)).toBe("A4 · 3 pages");
    expect(pdfPagesLabel(1)).toBe("A4 · 1 page");
  });
});

describe("exportContents", () => {
  it("lists every section of a full report", () => {
    const report = reportOf({
      expenses: [expense(500, "2026-11-01"), expense(250, "2026-11-02")],
      incomes: [income(48_000, "2026-10-30"), income(2_000, "2026-11-10")],
    });
    expect(exportContents(report)).toEqual([
      { title: "Income and budget", sub: "₹50,000 income · ₹45,000 budget" },
      { title: "Spending analysis", sub: "Income vs spent, by category" },
      { title: "Every transaction", sub: "2 expenses · 2 incomes" },
    ]);
  });

  it("names what's missing and leaves out empty sections", () => {
    const empty = reportOf({ cycle: { ...CYCLE, budgetPaise: null } });
    expect(exportContents(empty)).toEqual([
      { title: "Income and budget", sub: "No income · No budget" },
    ]);

    const spendOnly = reportOf({ expenses: [expense(500, "2026-11-01")] });
    expect(exportContents(spendOnly)).toEqual([
      { title: "Income and budget", sub: "No income · ₹45,000 budget" },
      { title: "Spending analysis", sub: "By category" },
      { title: "Every transaction", sub: "1 expense" },
    ]);

    const incomeOnly = reportOf({ incomes: [income(48_000, "2026-10-30")] });
    expect(exportContents(incomeOnly).slice(1)).toEqual([
      { title: "Spending analysis", sub: "Income vs spent" },
      { title: "Every transaction", sub: "1 income" },
    ]);
  });
});
