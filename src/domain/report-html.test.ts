import type {
  PaymentMethod,
  ReportCycle,
  ReportHtmlCategory,
  ReportHtmlData,
} from "@/types";

import { COLORS } from "@/theme/colors";

import { buildCycleReport } from "./report";
import {
  donutSvg,
  formatCycleRange,
  renderReportHtml,
  reportFileName,
  reportPageCount,
  summaryLine,
} from "./report-html";

/** 30 Oct – 29 Nov: 31 days. */
const CYCLE: ReportCycle = {
  startDate: "2026-10-30",
  endDate: "2026-11-29",
  budgetPaise: 4_500_000,
};
const LAST_DAY = "2026-11-29";
const FINISHED = "2026-12-13";

const ASSETS = {
  logoDataUri: "data:image/png;base64,TE9HTw==",
  fonts: { 600: "U0VNSUJPTEQ=", 700: "Qk9MRA==", 800: "RVhUUkFCT0xE" },
};

const FOOD: ReportHtmlCategory = { name: "Food & Dining", color: "orange" };
const RENT: ReportHtmlCategory = { name: "Rent", color: "violet" };

let seq = 0;

function expense(
  rupees: number,
  date: string,
  category: ReportHtmlCategory = FOOD,
  note: string | null = null,
  paymentMethod: PaymentMethod = "upi",
) {
  seq += 1;
  return {
    id: `e${String(seq).padStart(3, "0")}`,
    amountPaise: rupees * 100,
    date,
    categoryId: category.name,
    category,
    note,
    paymentMethod,
    createdAt: new Date(seq * 1000),
  };
}

function income(rupees: number, date: string, note: string | null = null) {
  seq += 1;
  return {
    id: `i${String(seq).padStart(3, "0")}`,
    amountPaise: rupees * 100,
    date,
    note,
    createdAt: new Date(seq * 1000),
  };
}

type Fixture = {
  cycle?: ReportCycle;
  today?: string;
  expenses?: ReturnType<typeof expense>[];
  incomes?: ReturnType<typeof income>[];
  period?: "cycles" | "dated" | "open-ended";
  tracksIncome?: boolean;
};

/** A report the way `getCycleReport` shapes it: each category share carries its row. */
function reportOf({
  cycle = CYCLE,
  today = LAST_DAY,
  expenses = [],
  incomes = [],
  period,
  tracksIncome,
}: Fixture): ReportHtmlData {
  const report = buildCycleReport({
    cycle,
    period,
    tracksIncome,
    today,
    expenses,
    incomes,
  });
  const byId = new Map(expenses.map((e) => [e.categoryId, e.category]));
  return {
    ...report,
    categories: report.categories.map((share) => ({
      ...share,
      category: byId.get(share.categoryId)!,
    })),
  };
}

function render(fixture: Fixture, ledgerName = "Personal"): string {
  return renderReportHtml({
    report: reportOf(fixture),
    ledgerName,
    generatedOn: "2026-12-13",
    assets: ASSETS,
  });
}

/** Each page's HTML, in order. */
function pages(html: string): string[] {
  return html.split('<div class="page">').slice(1);
}

function count(html: string, text: string): number {
  return html.split(text).length - 1;
}

/** Every expense on its own day, from the start of the cycle. */
function manyExpenses(n: number) {
  return Array.from({ length: n }, (_, i) =>
    expense(100 + i, `2026-11-${String((i % 29) + 1).padStart(2, "0")}`),
  );
}

beforeEach(() => {
  seq = 0;
});

describe("renderReportHtml", () => {
  it("renders a small report", () => {
    const html = render({
      expenses: [
        expense(18_000, "2026-11-15", RENT, null, "bank"),
        expense(398, "2026-11-01", FOOD, "Swiggy dinner"),
      ],
      incomes: [income(48_000, "2026-10-30", "Acme Labs")],
    });
    expect(html).toMatchSnapshot();
  });

  it("shows every section with income, a budget and expenses", () => {
    const html = render({
      expenses: [
        expense(18_000, "2026-11-15", RENT, null, "bank"),
        expense(24_288, "2026-11-01", FOOD, "Groceries run"),
      ],
      incomes: [
        income(40_000, "2026-10-30", "Acme Labs"),
        income(8_000, "2026-11-08"),
      ],
    });
    const [first, second] = pages(html);

    expect(pages(html)).toHaveLength(2);
    // Header
    expect(first).toContain("30 Oct – 29 Nov 2026");
    expect(first).toContain("Personal · Generated 13 Dec 2026");
    // Summary cards
    expect(first).toContain('<span class="cl">Income</span><span class="cv">₹48,000</span><span class="cs">2 entries</span>');
    expect(first).toContain('<span class="cl">Budget</span><span class="cv">₹45,000</span><span class="cs">94% used</span>');
    expect(first).toContain('<span class="cl">Spent</span><span class="cv">₹42,288</span><span class="cs">2 expenses</span>');
    expect(first).toContain(`<span class="cl">Left so far</span><span class="cv" style="color:${COLORS.light.success}">₹5,712</span><span class="cs">12% of income</span>`);
    // Analysis and the category table
    expect(first).toContain("Income vs spent");
    expect(first).toContain("By category");
    expect(first).toContain("<th>Category</th><th class=\"r\">Amount</th><th class=\"r\">Of spending</th><th class=\"r\">Of income</th>");
    expect(first).toContain("<td>Total spent</td><td class=\"r\">₹42,288.00</td><td class=\"r\">100%</td><td class=\"r\">88%</td>");
    // Transactions start on a new page.
    expect(first).not.toContain("Transactions");
    expect(second).toContain("<h2>Transactions</h2><span class=\"sub\">2 expenses · 2 incomes · oldest first</span>");
    expect(second).toContain('<td class="r">₹42,288.00</td><td class="r cr">₹48,000.00</td><td class="r">₹5,712.00</td></tr></tfoot>');
    // No closing "Income − Spent" card: page 1's cards already show it.
    expect(second).not.toContain("Income − Spent");
    expect(second).toContain("Amounts in Indian rupees.");
  });

  /** The Balance cell of every transaction row, in order. */
  const balances = (html: string) =>
    [...html.matchAll(/<td class="r b">([^<]*)<\/td>/g)].map((m) => m[1]);

  it("runs a balance down the transactions, below zero when spending comes first", () => {
    const html = render({
      expenses: [
        expense(300, "2026-11-01"),
        expense(1_250, "2026-11-05"),
      ],
      incomes: [income(1_000, "2026-11-03"), income(550, "2026-11-06")],
    });
    expect(balances(html)).toEqual(["-₹300.00", "₹700.00", "-₹550.00", "₹0.00"]);
    expect(html).toContain('<td class="r cr">₹1,550.00</td><td class="r">₹0.00</td></tr></tfoot>');
  });

  it("keeps the balance without income", () => {
    const html = render({
      expenses: [expense(500, "2026-11-01"), expense(250, "2026-11-02")],
    });
    expect(html).toContain('<th class="r">Balance</th>');
    expect(balances(html)).toEqual(["-₹500.00", "-₹750.00"]);
  });

  it("carries the balance across pages", () => {
    const html = render({ expenses: manyExpenses(40), incomes: [income(50_000, "2026-10-30")] });
    const all = balances(html);
    expect(all).toHaveLength(41);
    // 40 expenses of ₹100 to ₹139: ₹4,780.
    expect(all[40]).toBe("₹45,220.00");
    expect(balances(pages(html)[2])).toHaveLength(13);
  });

  it("explains the balance only when there are transactions", () => {
    const line = "Balance starts at ₹0 each cycle";
    expect(render({})).not.toContain(line);
    expect(render({ expenses: [expense(1, "2026-11-01")] })).toContain(line);
  });

  it("shows paise: always in tables, elsewhere only when there are some", () => {
    const html = render({
      expenses: [expense(99.5, "2026-11-01"), expense(99.5, "2026-11-02")],
      incomes: [income(500.25, "2026-10-30")],
    });
    expect(html).toContain('<span class="cl">Spent</span><span class="cv">₹199</span>');
    expect(html).toContain('<span class="cl">Income</span><span class="cv">₹500.25</span>');
    expect(html).toContain('<td class="r">₹99.50</td>');
    expect(html).toContain('<td class="r">₹199.00</td><td class="r cr">₹500.25</td><td class="r">₹301.25</td></tr></tfoot>');
    // Estimates stay whole.
    expect(html).toContain("Avg ₹6 a day");
  });

  it("shrinks an amount too wide for its column instead of cutting it", () => {
    const wide = render({ expenses: [expense(12_50_000.5, "2026-11-01")] });
    expect(wide).toMatch(/<td class="r" style="font-size:[\d.]+px">₹12,50,000\.50<\/td>/);
    const narrow = render({ expenses: [expense(500.5, "2026-11-01")] });
    expect(narrow).toContain('<td class="r">₹500.50</td>');
  });

  it("puts legend amounts under their labels only when they're too wide", () => {
    const legend = (rupees: number) =>
      render({
        expenses: [expense(100, "2026-11-01")],
        incomes: [income(rupees, "2026-11-01")],
      });
    expect(legend(48_000)).not.toContain('class="ac stack"');
    expect(legend(48_000.5)).toContain('class="ac stack"');
  });

  it("groups amounts the Indian way", () => {
    const html = render({
      expenses: [expense(1_25_000, "2026-11-01")],
      incomes: [income(1_00_00_000, "2026-11-01")],
    });
    expect(html).toContain("₹1,25,000");
    expect(html).toContain("₹1,00,00,000");
    expect(html).toContain("₹98,75,000");
  });

  it("describes entries by note, then by category or as Income", () => {
    const html = render({
      expenses: [
        expense(100, "2026-11-01", RENT, null, "bank"),
        expense(200, "2026-11-02", FOOD, "  Chai  ", "cash"),
      ],
      incomes: [income(5_000, "2026-11-03")],
    });
    expect(html).toContain('<td class="m">1 Nov</td><td class="ds">Rent</td>');
    expect(html).toContain('<td class="m">Bank</td><td class="r">₹100.00</td>');
    expect(html).toContain('<td class="m">2 Nov</td><td class="ds">Chai</td>');
    expect(html).toContain('<td class="m">Cash</td>');
    expect(html).toContain('<td class="m">3 Nov</td><td class="ds">Income</td>');
    expect(html).toContain('<td class="m">—</td><td class="r"></td><td class="r cr">₹5,000.00</td>');
  });

  it("leaves out income figures without income", () => {
    const html = render({ expenses: [expense(500, "2026-11-01")] });
    expect(html).not.toContain('<span class="cl">Income</span>');
    expect(html).not.toContain("Left so far");
    expect(html).not.toContain("Income vs spent");
    expect(html).not.toContain("Of income");
    expect(html).not.toContain("Income − Spent");
    expect(html).toContain("By category");
    expect(html).toContain("<h2>Transactions</h2><span class=\"sub\">1 expense · oldest first</span>");
    // No credits: the credit total stays empty.
    expect(html).toContain('<td class="r">₹500.00</td><td class="r cr"></td><td class="r">-₹500.00</td></tr></tfoot>');
    expect(html).toContain("grid-template-columns:repeat(1,minmax(0,1fr))\"><section class=\"ac cats\">");
  });

  it("leaves out the budget card without a budget", () => {
    const html = render({
      cycle: { ...CYCLE, budgetPaise: null },
      expenses: [expense(500, "2026-11-01")],
      incomes: [income(1_000, "2026-11-01")],
    });
    expect(html).not.toContain("Budget");
    expect(html).toContain("grid-template-columns:repeat(3,minmax(0,1fr))");
  });

  it("leaves out the category sections without expenses", () => {
    const html = render({ incomes: [income(1_000, "2026-11-01")] });
    expect(html).toContain("Income vs spent");
    expect(html).not.toContain("By category");
    expect(html).not.toContain("Total spent");
    expect(html).toContain("<h2>Transactions</h2><span class=\"sub\">1 income · oldest first</span>");
  });

  it("is one page with nothing in the cycle", () => {
    const html = render({});
    expect(pages(html)).toHaveLength(1);
    expect(html).toContain("Page 1 of 1");
    expect(html).not.toContain("Analysis");
    expect(html).not.toContain("Transactions");
    expect(html).toContain('<span class="cl">Spent</span><span class="cv">₹0</span><span class="cs">0 expenses</span>');
    expect(html).toContain("Amounts in Indian rupees.");
  });

  it("calls the leftover Saved once the cycle is over, red when overspent", () => {
    const html = render({
      today: FINISHED,
      expenses: [expense(1_200, "2026-11-01")],
      incomes: [income(1_000, "2026-11-01")],
    });
    expect(html).toContain(`<span class="cl">Saved</span><span class="cv" style="color:${COLORS.light.destructive}">-₹200</span><span class="cs">-20% of income</span>`);
    expect(html).toContain('<span class="ln">Overspent</span><span class="la">₹200</span>');
    expect(html).toContain('<span class="cv2">120%</span>');
  });

  it("escapes user text", () => {
    const html = render(
      {
        expenses: [
          expense(100, "2026-11-01", { name: "<b>Fun</b>", color: "pink" }, "a < b & c"),
        ],
      },
      "Tom & Jerry",
    );
    expect(html).toContain("a &lt; b &amp; c");
    expect(html).toContain("&lt;b&gt;Fun&lt;/b&gt;");
    expect(html).toContain("Tom &amp; Jerry · Generated");
    expect(html).not.toContain("<b>Fun</b>");
  });

  it("embeds the logo and the three Manrope weights", () => {
    const html = render({});
    expect(count(html, ASSETS.logoDataUri)).toBe(1); // once, in the styles
    for (const [weight, data] of Object.entries(ASSETS.fonts)) {
      expect(html).toContain(
        `font-weight:${weight};font-style:normal;src:url(data:font/ttf;base64,${data})`,
      );
    }
  });

  it("numbers the pages in a footer on each, with no other note", () => {
    const html = render({ expenses: manyExpenses(40), incomes: [income(50_000, "2026-11-01")] });
    const all = pages(html);
    expect(all).toHaveLength(3);
    all.forEach((page, i) => {
      expect(page).toContain(`Page ${i + 1} of 3`);
      expect(page).toContain(`<footer><span class="pn">Page ${i + 1} of 3</span></footer>`);
      expect(page).not.toContain("Made on this phone");
    });
  });

  it("repeats the table header on every transactions page, 28 rows to a full page", () => {
    const html = render({ expenses: manyExpenses(70) });
    const transactionPages = pages(html).slice(1);
    expect(transactionPages).toHaveLength(3);
    for (const page of transactionPages) {
      expect(count(page, "<th>Description</th>")).toBe(1);
      expect(page).toContain("Expense statement · 30 Oct – 29 Nov 2026");
    }
    expect(transactionPages[0]).toContain("<h2>Transactions</h2>");
    expect(transactionPages[1]).toContain('<h2>Transactions <span class="cont">(continued)</span></h2>');
    expect(count(transactionPages[0], '<td class="ds">')).toBe(28);
    expect(count(transactionPages[1], '<td class="ds">')).toBe(28);
    expect(count(transactionPages[2], '<td class="ds">')).toBe(14);
    // One totals row, on the last page.
    expect(count(html, "<td>Totals</td>")).toBe(1);
    expect(transactionPages[2]).toContain("<td>Totals</td>");
  });

  it("never leaves the totals row alone on a page", () => {
    // 29 rows fill the first transactions page with no room for the totals row.
    const html = render({ expenses: manyExpenses(29) });
    const [, firstTx, secondTx] = pages(html);
    expect(count(firstTx, '<td class="ds">')).toBe(28);
    expect(firstTx).not.toContain("Totals");
    expect(count(secondTx, '<td class="ds">')).toBe(1);
    expect(secondTx).toContain("<td>Totals</td>");
  });

  it("carries a long category table onto the next page", () => {
    const expenses = Array.from({ length: 20 }, (_, i) =>
      expense(1_000 - i, "2026-11-01", { name: `Category ${i + 1}`, color: "teal" }),
    );
    const html = render({ expenses });
    const [first, second, third] = pages(html);
    expect(count(first, "<th>Category</th>")).toBe(1);
    expect(first).not.toContain("Total spent");
    expect(second).toContain('<h2>Analysis <span class="cont">(continued)</span></h2>');
    expect(second).toContain("Total spent");
    expect(
      count(first, '<span class="cat"><span class="dot"') +
        count(second, '<span class="cat"><span class="dot"'),
    ).toBe(20);
    expect(third).toContain("<h2>Transactions</h2>");
    // The legend names four categories and folds the rest.
    expect(first).toContain('<span class="ln">16 more</span>');
  });
});

describe("summaryLine", () => {
  const expenses = () => [expense(3_100, "2026-10-30")];

  it("gives the day, the daily average and the projection while running", () => {
    expect(summaryLine(reportOf({ today: "2026-11-08", expenses: expenses() }))).toBe(
      "Running cycle, day 10 of 31 · Avg ₹310 a day · Projected ₹9,610",
    );
    expect(summaryLine(reportOf({ today: LAST_DAY, expenses: expenses() }))).toBe(
      "Running cycle, last day · Avg ₹100 a day · Projected ₹3,100",
    );
  });

  it("has no projection before day 4", () => {
    expect(summaryLine(reportOf({ today: "2026-11-01", expenses: expenses() }))).toBe(
      "Running cycle, day 3 of 31 · Avg ₹1,033 a day",
    );
  });

  it("gives the length and average of a finished cycle", () => {
    expect(summaryLine(reportOf({ today: FINISHED, expenses: expenses() }))).toBe(
      "Finished cycle · 31 days · Avg ₹100 a day",
    );
  });

  it("has no average without spending", () => {
    expect(summaryLine(reportOf({ today: FINISHED }))).toBe("Finished cycle · 31 days");
  });

  it("doesn't call a ledger's one period a cycle", () => {
    const line = (today: string, period: "dated" | "open-ended" = "dated") =>
      summaryLine(reportOf({ today, period }));
    expect(line("2026-11-01")).toBe("Day 3 of 31");
    expect(line(LAST_DAY)).toBe("Last day · Projected ₹0");
    expect(line(FINISHED)).toBe("Ended · 31 days");
    expect(line("2026-10-01")).toBe("Not started yet");
    expect(line(LAST_DAY, "open-ended")).toBe("Day 31, no end date");
  });

  it("projects nothing for a period with no end date", () => {
    const report = reportOf({
      today: "2026-11-08",
      period: "open-ended",
      expenses: expenses(),
    });
    expect(summaryLine(report)).toBe("Day 10, no end date · Avg ₹310 a day");
  });
});

describe("a ledger with Cycles and Income off", () => {
  it("has no cycle wording and no credit or balance", () => {
    const html = render({
      period: "dated",
      tracksIncome: false,
      expenses: [expense(3_100, "2026-10-30")],
    });
    const text = html.slice(html.indexOf("<body")).replace(/<[^>]*>/g, " ");
    expect(text).toContain("3,100");
    expect(text).not.toMatch(/cycle|income|balance|credit/i);
  });
});

describe("formatCycleRange", () => {
  it("names the year once within a year and both across a new year", () => {
    expect(formatCycleRange("2026-10-30", "2026-11-29")).toBe("30 Oct – 29 Nov 2026");
    expect(formatCycleRange("2026-12-14", "2027-01-13")).toBe("14 Dec 2026 – 13 Jan 2027");
  });
});

describe("donutSvg", () => {
  it("draws segments clockwise with a 2 px gap, like the boards", () => {
    const svg = donutSvg(
      [
        { share: 0.881, color: "#111214" },
        { share: 0.119, color: "#12805C" },
      ],
      "Income vs spent donut",
    );
    expect(svg).toContain('stroke="#111214" stroke-width="18" stroke-dasharray="296.9 339.3" stroke-dashoffset="0.0"');
    expect(svg).toContain('stroke="#12805C" stroke-width="18" stroke-dasharray="38.4 339.3" stroke-dashoffset="-298.9"');
  });

  it("closes the ring for a single segment and skips empty ones", () => {
    const svg = donutSvg(
      [
        { share: 1, color: "#111214" },
        { share: 0, color: "#12805C" },
      ],
      "x",
    );
    expect(svg).toContain('stroke-dasharray="339.3 339.3"');
    expect(svg).not.toContain("#12805C");
  });
});

describe("reportPageCount", () => {
  it("counts the pages renderReportHtml makes", () => {
    const fixtures: Fixture[] = [
      {},
      { expenses: [expense(250, "2026-11-01")] },
      { expenses: manyExpenses(41), incomes: [income(48_000, "2026-10-30")] },
      { expenses: manyExpenses(70) },
    ];
    for (const fixture of fixtures) {
      expect(reportPageCount(reportOf(fixture))).toBe(pages(render(fixture)).length);
    }
    expect(reportPageCount(reportOf({}))).toBe(1);
  });
});

describe("reportFileName", () => {
  it("names the file after the cycle's dates", () => {
    expect(reportFileName("2026-10-30", "2026-11-29")).toBe("Cowrie_30Oct-29Nov.pdf");
  });

  it("adds the years to a cycle that runs into a new year", () => {
    expect(reportFileName("2026-12-14", "2027-01-13")).toBe(
      "Cowrie_14Dec2026-13Jan2027.pdf",
    );
  });
});
