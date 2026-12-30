/**
 * The cycle report as print-ready HTML for `expo-print` (A4, light palette only), from the
 * "NB · Export · PDF (A4)" boards: page 1 has the header, summary cards, analysis donuts and
 * the category table; the transactions start on a new page, with the table header repeated
 * on every page and a totals row.
 *
 * The pages are laid out here, not by the print engine: every block has a fixed height, so
 * the template knows where each page ends and can print "Page 2 of 3", which Android's
 * print-to-PDF can't do on its own. Empty sections are left out.
 */

import type {
  CalendarDate,
  Paise,
  ReportFontWeight,
  ReportHtmlData,
  ReportHtmlExpense,
  ReportHtmlIncome,
  ReportHtmlInput,
  StatementRow,
} from "@/types";

import { categoryColor } from "@/theme/categories";
import { COLORS } from "@/theme/colors";

import {
  formatPercent,
  formatSpentOfIncome,
} from "./analytics";
import { formatDayMonth, formatDayMonthYear, parseDate } from "./dates";
import { PAYMENT_METHOD_LABELS } from "./entries";
import { formatINR } from "./money";

/** The weights the template's text uses; the caller embeds one Manrope TTF for each. */
export const REPORT_FONT_WEIGHTS: readonly ReportFontWeight[] = [600, 700, 800];

const C = COLORS.light;
const INK = C.foreground;
const TEXT_2 = C.mutedForeground;

/** Categories named in the donut legend before the rest fold into "N more". */
const LEGEND_CATEGORIES = 4;

// ── Page geometry (CSS px; A4 is 793.7 × 1122.5) ───────────────────────────────────────────

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1122;
const PAD_TOP = 48;
const PAD_X = 52;
/** Between the side paddings. */
const CONTENT_WIDTH = PAGE_WIDTH - 2 * PAD_X;
const GAP = 20;
/** Content stops here: the footer's rule sits at about 1063, with some air above it. */
const CONTENT_BOTTOM = 1044;

/**
 * Block heights, measured in a browser with Manrope, rounded up. Rows measure 29; counting
 * 30 keeps a little air and gives the boards' 28 rows on a full transactions page.
 */
const H = {
  firstHeader: 80,
  pageHeader: 39,
  cards: 94,
  /** The status line under the cards (it pulls up 4 px). */
  cardsNote: 13,
  sectionTitle: 32,
  continuedTitle: 28,
  analysis: 217,
  tableHead: 37,
  tableRow: 30,
  tableFoot: 36,
  /** One line of the closing note. */
  endNoteLine: 18,
} as const;

/** A table starts on a page only if its header and this many rows fit. */
const MIN_ROWS_WITH_HEAD = 3;

// ── Entry point ────────────────────────────────────────────────────────────────────────────

/** The whole report as one HTML document, ready for `Print.printToFileAsync({ html })`. */
export function renderReportHtml({
  report,
  ledgerName,
  generatedOn,
  assets,
}: ReportHtmlInput): string {
  const range = formatCycleRange(report.cycle.startDate, report.cycle.endDate);
  const pages = layoutPages(report, range, ledgerName, generatedOn);
  const body = pages
    .map(
      (parts, i) =>
        `<div class="page">${parts.join("")}<footer><span class="pn">Page ${i + 1} of ${pages.length}</span></footer></div>`,
    )
    .join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(`Cowrie · ${range}`)}</title><style>${fontFaces(assets.fonts)}${logoStyle(assets.logoDataUri)}${STYLES}</style></head><body>${body}</body></html>`;
}

/** How many A4 pages `renderReportHtml` makes for this report (the Export screen's "3 pages"). */
export function reportPageCount(report: ReportHtmlData): number {
  // The ledger name and date only change words in fixed-height headers, not where pages end.
  return layoutPages(report, "", "", report.cycle.startDate).length;
}

/**
 * The PDF's file name, from the cycle's dates: "Cowrie_30Oct-29Nov.pdf". The year shows
 * only on a cycle that runs into a new one: "Cowrie_14Dec2026-13Jan2027.pdf".
 */
export function reportFileName(start: CalendarDate, end: CalendarDate): string {
  const sameYear = parseDate(start).year === parseDate(end).year;
  const part = (date: CalendarDate) => {
    const text = sameYear ? formatDayMonth(date) : formatDayMonthYear(date);
    return text.replace(/\s+/g, "");
  };
  return `Cowrie_${part(start)}-${part(end)}.pdf`;
}

/** Each page's blocks, header first; the footer is added per page by the caller. */
function layoutPages(
  report: ReportHtmlData,
  range: string,
  ledgerName: string,
  generatedOn: CalendarDate,
): string[][] {
  const pager = createPager(pageHeader(range));

  pager.start(firstHeader(report, range, ledgerName, generatedOn), H.firstHeader);
  pager.add(summaryCards(report), H.cards);
  pager.add(summaryNote(report), H.cardsNote);

  const analysis = analysisCards(report);
  if (analysis) {
    pager.addTogether([
      { html: sectionTitle("Analysis"), height: H.sectionTitle },
      { html: analysis, height: H.analysis },
    ]);
  }
  if (report.categories.length > 0) {
    const table = categoryTable(report);
    pager.addTable({
      ...table,
      continuedTitle: continuedTitle("Analysis"),
    });
  }

  if (report.statement.length > 0) {
    pager.newPage();
    const table = transactionsTable(report);
    pager.addTable({
      ...table,
      title: { html: transactionsTitle(report), height: H.continuedTitle },
      continuedTitle: continuedTitle("Transactions"),
    });
  }
  const note = endNoteLines(report);
  pager.add(endNote(note), H.endNoteLine * note.length);

  return pager.pages();
}

// ── Pagination ─────────────────────────────────────────────────────────────────────────────

type Block = { html: string; height: number };

type TableParts = {
  /** Added to the table's "t" class. */
  className?: string;
  /** `<colgroup>` and `<thead>`: repeated on every page the table reaches. */
  head: string;
  rows: string[];
  /** The totals row: it stays with at least one body row, on the table's last page. */
  foot: string | null;
  /** Above the table on its first page (with it, never apart). */
  title?: Block;
  /** Above the table on every page it continues onto. */
  continuedTitle: Block;
};

function createPager(header: string) {
  const pages: string[][] = [];
  let y = 0;
  /** Whether the current page has anything past its header. */
  let hasContent = false;

  const room = () => CONTENT_BOTTOM - y - GAP;

  function start(html: string, height: number) {
    pages.push([html]);
    y = PAD_TOP + height;
    hasContent = false;
  }

  function newPage() {
    start(header, H.pageHeader);
  }

  function push({ html, height }: Block) {
    pages[pages.length - 1].push(html);
    y += GAP + height;
    hasContent = true;
  }

  /** Blocks that must share a page: moved to the next page together if they don't fit. */
  function addTogether(blocks: Block[]) {
    const height = blocks.reduce((sum, b) => sum + b.height, 0) + GAP * (blocks.length - 1);
    if (hasContent && height > room()) newPage();
    for (const block of blocks) push(block);
  }

  function addTable({ className, head, rows, foot, title, continuedTitle }: TableParts) {
    let next = 0;
    let heading = title;
    const nextPage = () => {
      newPage();
      heading = continuedTitle;
    };

    while (next < rows.length) {
      const titleHeight = heading ? heading.height + GAP : 0;
      const space = room() - titleHeight - H.tableHead;
      const fit = Math.max(0, Math.floor(space / H.tableRow));
      const left = rows.length - next;
      if (hasContent && fit < Math.min(MIN_ROWS_WITH_HEAD, left)) {
        nextPage();
        continue;
      }

      let take = Math.max(1, Math.min(fit, left));
      let withFoot = take === left;
      if (withFoot && foot !== null && take * H.tableRow + H.tableFoot > space) {
        // The totals row doesn't fit under the last rows: carry a row over so it never
        // starts a page alone. A single row moves on with it.
        if (left > 1) {
          take = left - 1;
          withFoot = false;
        } else if (hasContent) {
          nextPage();
          continue;
        }
      }

      if (heading) push(heading);
      const tfoot = withFoot && foot !== null ? foot : "";
      push({
        html: `<table class="${className ? `t ${className}` : "t"}">${head}<tbody>${rows.slice(next, next + take).join("")}</tbody>${tfoot}</table>`,
        height: H.tableHead + take * H.tableRow + (tfoot ? H.tableFoot : 0),
      });
      next += take;
      if (next < rows.length) nextPage();
    }
  }

  function add(html: string, height: number) {
    if (hasContent && height > room()) newPage();
    push({ html, height });
  }

  return { start, newPage, add, addTogether, addTable, pages: () => pages };
}

// ── Header ─────────────────────────────────────────────────────────────────────────────────

/** "30 Oct – 29 Nov 2026"; "14 Dec 2026 – 13 Jan 2027" across a new year. */
export function formatCycleRange(start: CalendarDate, end: CalendarDate): string {
  const startYear = parseDate(start).year;
  const endYear = parseDate(end).year;
  return startYear === endYear
    ? `${formatDayMonth(start)} – ${formatDayMonthYear(end)}`
    : `${formatDayMonthYear(start)} – ${formatDayMonthYear(end)}`;
}

function firstHeader(
  report: ReportHtmlData,
  range: string,
  ledgerName: string,
  generatedOn: CalendarDate,
): string {
  return `<header class="h1"><div class="brand"><span class="logo" role="img" aria-label="Cowrie logo"></span><div class="col"><span class="name">Cowrie</span><span class="kind">Expense statement</span></div></div><div class="cycle"><span class="eyebrow">${report.summary.period === "cycles" ? "Cycle" : "Period"}</span><span class="range">${escapeHtml(range)}</span><span class="meta">${escapeHtml(ledgerName)} · Generated ${formatDayMonthYear(generatedOn)}</span></div></header>`;
}

function pageHeader(range: string): string {
  return `<header class="h2"><span class="logo-s" role="img" aria-label="Cowrie logo"></span><span class="name-s">Cowrie</span><span class="sub">Expense statement · ${escapeHtml(range)}</span></header>`;
}

function sectionTitle(text: string): string {
  return `<h2 class="st">${escapeHtml(text)}</h2>`;
}

function continuedTitle(text: string): Block {
  return {
    html: `<div class="tt"><h2>${escapeHtml(text)} <span class="cont">(continued)</span></h2></div>`,
    height: H.continuedTitle,
  };
}

// ── Summary ────────────────────────────────────────────────────────────────────────────────

function summaryCards(report: ReportHtmlData): string {
  const { summary } = report;
  const expenseCount = report.statement.filter((r) => r.kind === "debit").length;
  const incomeCount = report.statement.length - expenseCount;
  const cards: ((room: number) => string)[] = [];

  if (summary.incomePaise > 0) {
    cards.push(card("Income", money(summary.incomePaise), count(incomeCount, "entry", "entries")));
  }
  if (summary.budgetPaise !== null && summary.budgetPaise > 0) {
    cards.push(
      card(
        "Budget",
        money(summary.budgetPaise),
        summary.budgetUsed === null ? "" : `${formatPercent(summary.budgetUsed)} used`,
      ),
    );
  }
  cards.push(card("Spent", money(summary.spentPaise), count(expenseCount, "expense", "expenses")));
  if (summary.leftPaise !== null && summary.savingsRate !== null) {
    cards.push(
      card(
        summary.leftLabel,
        money(summary.leftPaise),
        `${formatPercent(summary.savingsRate)} of income`,
        summary.leftPaise < 0 ? C.destructive : C.success,
      ),
    );
  }

  // What a card's amount gets: its share of the row, less its padding and border.
  const room = (CONTENT_WIDTH - 12 * (cards.length - 1)) / cards.length - 31;
  return `<div class="cards" style="grid-template-columns:repeat(${cards.length},minmax(0,1fr))">${cards.map((render) => render(room)).join("")}</div>`;
}

function card(label: string, value: string, sub: string, color?: string) {
  return (room: number): string => {
    const style = styleAttr(color && `color:${color}`, shrinkToFit(value, room, 22));
    return `<div class="card"><span class="cl">${escapeHtml(label)}</span><span class="cv"${style}>${value}</span><span class="cs">${escapeHtml(sub)}</span></div>`;
  };
}

/** How far the cycle has got: "Running cycle, day 12 of 31", "Finished cycle · 31 days". */
function cycleProgressText(summary: ReportHtmlData["summary"]): string {
  const { status, daysElapsed, daysInCycle } = summary;
  switch (status) {
    case "running":
      return daysElapsed >= daysInCycle
        ? "Running cycle, last day"
        : `Running cycle, day ${daysElapsed} of ${daysInCycle}`;
    case "finished":
      return `Finished cycle · ${count(daysInCycle, "day", "days")}`;
    case "upcoming":
      return "Upcoming cycle";
  }
}

/** The same for a ledger's one period (Cycles off): "Day 3 of 7", "Day 40, no end date". */
function periodProgressText(summary: ReportHtmlData["summary"]): string {
  const { period, status, daysElapsed, daysInCycle } = summary;
  if (status === "upcoming") return "Not started yet";
  if (period === "open-ended") return `Day ${daysElapsed}, no end date`;
  if (status === "finished") return `Ended · ${count(daysInCycle, "day", "days")}`;
  return daysElapsed >= daysInCycle ? "Last day" : `Day ${daysElapsed} of ${daysInCycle}`;
}

/** "Running cycle, day 12 of 31 · Avg ₹1,364 a day · Projected ₹42,288". */
export function summaryLine(report: ReportHtmlData): string {
  const { summary } = report;
  const parts: string[] = [
    summary.period === "cycles" ? cycleProgressText(summary) : periodProgressText(summary),
  ];
  if (summary.spentPaise > 0 && summary.daysElapsed > 0) {
    const perDay = Math.round(summary.spentPaise / summary.daysElapsed);
    parts.push(`Avg ${formatINR(perDay, { decimals: "never" })} a day`);
  }
  if (summary.projection.kind === "ready") {
    parts.push(`Projected ${formatINR(summary.projection.projectedPaise, { decimals: "never" })}`);
  }
  return parts.join(" · ");
}

function summaryNote(report: ReportHtmlData): string {
  const line = summaryLine(report);
  return `<p class="note">${escapeHtml(line)}</p>`;
}

// ── Analysis ───────────────────────────────────────────────────────────────────────────────

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Room for the amount inside the ring (the hole is 90 px across). */
const DONUT_HOLE = 82;
/** The widest legend amount that fits beside its label and share. */
const LEGEND_AMOUNT = 52;
/** The space between donut segments, along the ring. */
const SEGMENT_GAP = 2;

type Segment = { share: number; color: string };

/** A ring of segments in order, clockwise from 12 o'clock, as on the boards. */
export function donutSvg(segments: readonly Segment[], label: string): string {
  const shown = segments.filter((s) => s.share > 0);
  let at = 0;
  const arcs = shown.map(({ share, color }) => {
    const length =
      shown.length === 1 ? CIRCUMFERENCE : Math.max(0, share * CIRCUMFERENCE - SEGMENT_GAP);
    const arc = `<circle cx="66" cy="66" r="${RADIUS}" fill="none" stroke="${color}" stroke-width="18" stroke-dasharray="${fixed(length)} ${fixed(CIRCUMFERENCE)}" stroke-dashoffset="${fixed(-at)}" transform="rotate(-90 66 66)"></circle>`;
    at += share * CIRCUMFERENCE;
    return arc;
  });
  return `<svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="${escapeAttr(label)}"><circle cx="66" cy="66" r="${RADIUS}" fill="none" stroke="${C.track}" stroke-width="18"></circle>${arcs.join("")}</svg>`;
}

function analysisCards(report: ReportHtmlData): string | null {
  const cards: string[] = [];
  const split = report.incomeSplit;
  if (split) {
    const stacked = [
      split.spentPaise,
      split.overspentPaise,
      split.leftPaise,
      split.incomePaise,
    ].some((paise) => amountWidth(money(paise), 12.5) > LEGEND_AMOUNT);
    const legend = [
      legendRow(INK, "Spent", money(split.spentPaise), formatSpentOfIncome(split.spentPaise / split.incomePaise)),
      split.overspentPaise > 0
        ? legendRow(C.destructive, "Overspent", money(split.overspentPaise), "")
        : legendRow(C.success, "Left", money(split.leftPaise), formatPercent(split.leftShare)),
      `<div class="rule"></div>`,
      legendRow(null, "Income", money(split.incomePaise), ""),
    ];
    cards.push(
      analysisCard(
        "Income vs spent",
        "How much of the income went",
        donutSvg(
          [
            { share: split.spentShare, color: INK },
            { share: split.leftShare, color: C.success },
          ],
          "Income vs spent donut",
        ),
        formatSpentOfIncome(split.spentPaise / split.incomePaise),
        legend,
        stacked ? "stack" : undefined,
      ),
    );
  }

  if (report.categories.length > 0) {
    const named = report.categories.length > LEGEND_CATEGORIES + 1
      ? report.categories.slice(0, LEGEND_CATEGORIES)
      : report.categories;
    const rest = report.categories.slice(named.length);
    const legend = named.map((c) =>
      legendRow(hue(c.category.color), c.category.name, "", formatPercent(c.shareOfSpending)),
    );
    if (rest.length > 0) {
      const restShare = rest.reduce((sum, c) => sum + c.shareOfSpending, 0);
      legend.push(legendRow(C.subtle, `${rest.length} more`, "", formatPercent(restShare)));
    }
    cards.push(
      analysisCard(
        "By category",
        "Share of spending",
        donutSvg(
          report.categories.map((c) => ({
            share: c.shareOfSpending,
            color: hue(c.category.color),
          })),
          "Spending by category donut",
        ),
        money(report.summary.spentPaise),
        legend,
        "cats",
      ),
    );
  }

  if (cards.length === 0) return null;
  return `<div class="analysis" style="grid-template-columns:repeat(${cards.length},minmax(0,1fr))">${cards.join("")}</div>`;
}

function analysisCard(
  title: string,
  subtitle: string,
  donut: string,
  centre: string,
  legend: string[],
  /**
   * "cats": user-named rows, cut with an ellipsis when too long. "stack": each amount under
   * its label, when they don't fit side by side.
   */
  variant?: "cats" | "stack",
): string {
  return `<section class="ac${variant ? ` ${variant}` : ""}"><div class="col"><h3>${escapeHtml(title)}</h3><span class="sub">${escapeHtml(subtitle)}</span></div><div class="ab"><div class="donut">${donut}<div class="centre"><span class="cv2"${styleAttr(shrinkToFit(centre, DONUT_HOLE, 17))}>${centre}</span><span class="cl2">spent</span></div></div><div class="legend">${legend.join("")}</div></div></section>`;
}

/** A legend line: dot, label, amount, share. A null colour draws a hollow ink dot. */
function legendRow(color: string | null, label: string, amount: string, share: string): string {
  const dot = color === null
    ? `<span class="ld hollow"></span>`
    : `<span class="ld" style="background:${color}"></span>`;
  return `<div class="lr">${dot}<span class="ln">${escapeHtml(label)}</span><span class="la">${amount}</span><span class="lp">${share}</span></div>`;
}

function categoryTable(report: ReportHtmlData): Omit<TableParts, "continuedTitle"> {
  const withIncome = report.summary.incomePaise > 0;
  const widths = withIncome ? [46, 20, 17, 17] : [54, 23, 23];
  const heads = ["Category", "Amount", "Of spending", ...(withIncome ? ["Of income"] : [])];
  const head = tableHead(widths, heads, 1);

  const rows = report.categories.map((c) => {
    const cells = [
      `<td><span class="cat"><span class="dot" style="background:${hue(c.category.color)}"></span>${escapeHtml(c.category.name)}</span></td>`,
      `<td class="r">${tableMoney(c.amountPaise)}</td>`,
      `<td class="r">${formatPercent(c.shareOfSpending)}</td>`,
      ...(withIncome
        ? [`<td class="r">${c.shareOfIncome === null ? "" : formatPercent(c.shareOfIncome)}</td>`]
        : []),
    ];
    return `<tr>${cells.join("")}</tr>`;
  });

  const { spentOfIncome } = report.summary;
  const foot = `<tfoot><tr><td>Total spent</td><td class="r">${tableMoney(report.summary.spentPaise)}</td><td class="r">100%</td>${withIncome ? `<td class="r">${spentOfIncome === null ? "" : formatSpentOfIncome(spentOfIncome)}</td>` : ""}</tr></tfoot>`;

  return { head, rows, foot };
}

// ── Transactions ───────────────────────────────────────────────────────────────────────────

function transactionsTitle(report: ReportHtmlData): string {
  const expenses = report.statement.filter((r) => r.kind === "debit").length;
  const incomes = report.statement.length - expenses;
  const counts = [
    expenses > 0 ? count(expenses, "expense", "expenses") : null,
    incomes > 0 ? count(incomes, "income", "incomes") : null,
    "oldest first",
  ].filter(Boolean);
  return `<div class="tt"><h2>Transactions</h2><span class="sub">${counts.join(" · ")}</span></div>`;
}

/** Room for an amount in the transactions table's columns (see its widths), less padding. */
const TX_ROOM = { amount: 84, balance: 92 } as const;

function transactionsTable(report: ReportHtmlData): Omit<TableParts, "continuedTitle"> {
  // With Income off there's nothing to credit or balance: just what was spent.
  const withIncome = report.summary.tracksIncome;
  const head = withIncome
    ? tableHead(
        [9, 18.1, 18, 9.9, 14.6, 14.6, 15.8],
        ["Date", "Description", "Category", "Method", "Debit", "Credit", "Balance"],
        4,
      )
    : tableHead(
        [10, 38, 25, 12, 15],
        ["Date", "Description", "Category", "Method", "Amount"],
        4,
      );

  let debit = 0;
  let credit = 0;
  // The balance starts at ₹0 each cycle, so without income it only goes down.
  const rows = report.statement.map((row) => {
    if (row.kind === "debit") debit += row.amountPaise;
    else credit += row.amountPaise;
    return statementRow(row, withIncome ? credit - debit : null);
  });
  const foot = `<tfoot><tr><td></td><td>Totals</td><td></td><td></td>${debit > 0 ? amountCell("r", debit, TX_ROOM.amount, 14) : '<td class="r"></td>'}${withIncome ? `${credit > 0 ? amountCell("r cr", credit, TX_ROOM.amount, 14) : '<td class="r cr"></td>'}${amountCell("r", credit - debit, TX_ROOM.balance, 14)}` : ""}</tr></tfoot>`;

  return { className: "tx", head, rows, foot };
}

function statementRow(
  row: StatementRow<ReportHtmlExpense, ReportHtmlIncome>,
  /** Null with Income off: no Credit and Balance cells. */
  balancePaise: number | null,
): string {
  const balance = balancePaise === null ? "" : amountCell("r b", balancePaise, TX_ROOM.balance);
  const date = `<td class="m">${formatDayMonth(row.date)}</td>`;
  if (row.kind === "credit") {
    const description = row.entry.note?.trim() || "Income";
    return `<tr>${date}<td class="ds">${escapeHtml(description)}</td><td><span class="cat in"><span class="dot" style="background:${C.success}"></span>Income</span></td><td class="m">—</td><td class="r"></td>${amountCell("r cr", row.amountPaise, TX_ROOM.amount)}${balance}</tr>`;
  }
  const { category } = row.entry;
  const description = row.entry.note?.trim() || category.name;
  return `<tr>${date}<td class="ds">${escapeHtml(description)}</td><td><span class="cat"><span class="dot" style="background:${hue(category.color)}"></span>${escapeHtml(category.name)}</span></td><td class="m">${PAYMENT_METHOD_LABELS[row.entry.paymentMethod]}</td>${amountCell("r", row.amountPaise, TX_ROOM.amount)}${balancePaise === null ? "" : '<td class="r cr"></td>'}${balance}</tr>`;
}

function endNoteLines(report: ReportHtmlData): string[] {
  const { period, tracksIncome } = report.summary;
  const cycles = period === "cycles";
  const lines = [
    cycles
      ? "Amounts in Indian rupees. A cycle includes both its start and end dates."
      : "Amounts in Indian rupees. The period includes both its first and last day.",
  ];
  if (report.statement.length > 0 && tracksIncome) {
    lines.push(
      `Balance starts at ₹0${cycles ? " each cycle" : ""}: income minus expenses up to that row.`,
    );
  }
  return lines;
}

function endNote(lines: string[]): string {
  return `<p class="fine">${lines.join("<br>")}</p>`;
}

// ── Helpers ────────────────────────────────────────────────────────────────────────────────

/** `<colgroup>` + `<thead>`; columns from `rightFrom` on are right-aligned amounts. */
function tableHead(widths: number[], labels: string[], rightFrom: number): string {
  const cols = widths.map((w) => `<col style="width:${w}%">`).join("");
  const ths = labels
    .map((label, i) => `<th${i >= rightFrom ? ' class="r"' : ""}>${escapeHtml(label)}</th>`)
    .join("");
  return `<colgroup>${cols}</colgroup><thead><tr>${ths}</tr></thead>`;
}

/**
 * About how wide an amount prints in Manrope ExtraBold (measured: digits and ₹ 0.624 em,
 * comma and point 0.32 em, minus 0.27 em). The lighter weights are slightly narrower.
 */
function amountWidth(text: string, size: number): number {
  let em = 0;
  for (const char of text) {
    em += char === "," || char === "." ? 0.32 : char === "-" ? 0.27 : 0.624;
  }
  return em * size;
}

/** `font-size` for an amount too wide for `room` at `size`, so it's never cut; "" if it fits. */
function shrinkToFit(text: string, room: number, size: number): string {
  const width = amountWidth(text, size);
  if (width <= room) return "";
  return `font-size:${(Math.floor((size * room * 10) / width) / 10).toFixed(1)}px`;
}

function styleAttr(...styles: (string | undefined)[]): string {
  const css = styles.filter(Boolean).join(";");
  return css ? ` style="${css}"` : "";
}

/** A right-aligned amount cell of the transactions table. */
function amountCell(className: string, paise: Paise, room: number, size = 13): string {
  const text = tableMoney(paise);
  return `<td class="${className}"${styleAttr(shrinkToFit(text, room, size))}>${text}</td>`;
}

/** A real amount, exact, with paise only when there are some (cards, donuts, legends). */
function money(paise: Paise): string {
  return formatINR(paise);
}

/** The same in a table: always two decimals, so the columns line up. */
function tableMoney(paise: Paise): string {
  return formatINR(paise, { decimals: "always" });
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function hue(key: string): string {
  return categoryColor(key, "light").solid;
}

function fixed(n: number): string {
  return (Math.abs(n) < 0.05 ? 0 : n).toFixed(1);
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, "&quot;");
}

/** The logo, embedded once and drawn in every page header. */
function logoStyle(dataUri: string): string {
  return `.logo,.logo-s{background-image:url("${escapeAttr(dataUri)}")}`;
}

function fontFaces(fonts: Record<ReportFontWeight, string>): string {
  return REPORT_FONT_WEIGHTS.map(
    (weight) =>
      `@font-face{font-family:"Manrope";font-weight:${weight};font-style:normal;src:url(data:font/ttf;base64,${fonts[weight]}) format("truetype")}`,
  ).join("");
}

const STYLES = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:${C.card}}
body{font-family:"Manrope",system-ui,sans-serif;color:${INK};font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:${PAGE_WIDTH}px;height:${PAGE_HEIGHT}px;padding:${PAD_TOP}px ${PAD_X}px 0;display:flex;flex-direction:column;gap:${GAP}px;position:relative;overflow:hidden;background:${C.card};break-after:page;page-break-after:always}
.page:last-child{break-after:auto;page-break-after:auto}
.col{display:flex;flex-direction:column;gap:1px}
.sub{font-size:12px;font-weight:600;color:${TEXT_2}}
.h1{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding-bottom:16px;border-bottom:2.5px solid ${INK}}
.brand{display:flex;align-items:center;gap:12px}
.logo,.logo-s{display:block;flex-shrink:0;background-position:center;background-size:contain;background-repeat:no-repeat}
.logo{width:52px;height:52px}
.name{font-size:28px;font-weight:800;letter-spacing:-.8px;line-height:32px}
.kind{font-size:12px;font-weight:700;color:${TEXT_2}}
.cycle{display:flex;flex-direction:column;align-items:flex-end;gap:2px;text-align:right}
.eyebrow{font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:${TEXT_2}}
.range{font-size:18px;font-weight:800}
.meta{font-size:12px;font-weight:600;color:${TEXT_2}}
.h2{display:flex;align-items:center;gap:10px;padding-bottom:12px;border-bottom:1.5px solid ${INK}}
.logo-s{width:26px;height:26px}
.name-s{font-size:15px;font-weight:800}
.h2 .sub{flex:1;font-size:13px}
.cards{display:grid;gap:12px}
.card{border:1.5px solid ${INK};border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:3px;background:${C.card}}
.cl{font-size:12px;font-weight:700;color:${TEXT_2}}
.cv{font-size:22px;font-weight:800;line-height:30px;letter-spacing:-.5px;white-space:nowrap}
.cs{font-size:11.5px;font-weight:700;color:${TEXT_2}}
.note{margin:-4px 0 0;font-size:12px;font-weight:600;color:${TEXT_2}}
.st{margin:4px 0 0;font-size:20px;font-weight:800;letter-spacing:-.3px}
.tt{display:flex;align-items:baseline;justify-content:space-between}
.tt h2{margin:0;font-size:20px;font-weight:800;letter-spacing:-.3px}
.cont{font-weight:600;color:${TEXT_2}}
.analysis{display:grid;gap:14px}
.ac{border:1.5px solid ${INK};border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px}
.ac h3{margin:0;font-size:15px;font-weight:800}
.ab{display:flex;align-items:center;gap:16px}
.donut{position:relative;width:132px;height:132px;flex-shrink:0}
.centre{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.cv2{font-size:17px;font-weight:800;letter-spacing:-.3px}
.cl2{font-size:11px;font-weight:700;color:${TEXT_2}}
.legend{flex:1;min-width:0;display:flex;flex-direction:column;gap:9px}
.lr{display:flex;align-items:center;gap:8px;font-size:12.5px}
.ld{width:9px;height:9px;border-radius:999px;flex-shrink:0}
.ld.hollow{background:${C.card};border:1.5px solid ${INK}}
.ln{flex:1;font-weight:700;white-space:nowrap}
.cats .ln{min-width:0;overflow:hidden;text-overflow:ellipsis}
.la{font-weight:600;color:${TEXT_2}}
.stack .lr{display:grid;grid-template-columns:8px 1fr auto;column-gap:8px;row-gap:0}
.stack .la{grid-column:2/4;grid-row:2}
.stack .lp{grid-column:3;grid-row:1}
.lp{min-width:32px;text-align:right;font-weight:800}
.rule{height:1px;background:${C.hairline}}
.t{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;font-size:13px}
.t th{text-align:left;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:${INK};background:${C.background};padding:9px 10px;border-bottom:2px solid ${INK};border-top:2px solid ${INK};white-space:nowrap;overflow:hidden}
.t td{padding:0 10px;height:29px;border-bottom:1px solid ${C.hairline};font-weight:600;color:${INK};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t tbody tr:last-child td{border-bottom:2px solid ${INK}}
.t tfoot td{height:36px;font-weight:800;font-size:14px;border-bottom:0;background:${C.brandSoft}}
.t.tx th,.t.tx td{padding-left:8px;padding-right:8px}
.t .r{text-align:right}
.t .b{font-weight:700}
.t .m{color:${TEXT_2}}
.t .ds{font-weight:700}
.t .cr{color:${C.success};font-weight:800}
.cat{display:inline-flex;align-items:center;gap:8px}
.cat.in{color:${C.success}}
.dot{width:8px;height:8px;border-radius:999px;flex-shrink:0}
.fine{margin:0;font-size:12px;line-height:18px;font-weight:600;color:${TEXT_2}}
footer{position:absolute;left:${PAD_X}px;right:${PAD_X}px;bottom:32px;display:flex;justify-content:flex-end;padding-top:10px;border-top:1px solid ${C.hairline};font-size:12px;font-weight:600;color:${TEXT_2}}
.pn{font-weight:800;color:${INK}}
`
  .replace(/\n/g, "");
