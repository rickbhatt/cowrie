import { daysLeftLabel } from "@/components/home/labels";
import { formatINR } from "@/domain/money";
import type { CycleStatus, LedgerView, ReportHtmlData } from "@/types";

/** The Export screen's list of what the PDF holds: a title and a line under it. */
type ExportContent = { title: string; sub: string };

/**
 * Under the cycle's dates on Export: "Running · 9 days left", "Running · Last day", "Finished",
 * or "No end date · up to today".
 */
export function exportCycleCaption(
  status: CycleStatus,
  daysLeftWithToday: number,
  period: LedgerView["period"] = "cycles",
): string {
  if (period === "open-ended") return "No end date · up to today";
  if (status === "finished") return "Finished";
  return `Running · ${daysLeftLabel(status, daysLeftWithToday)}`;
}

/** Under the PDF's file name: "A4 · 3 pages", "A4 · 1 page". */
export function pdfPagesLabel(pages: number): string {
  return `A4 · ${pages} ${pages === 1 ? "page" : "pages"}`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * What the PDF holds, one line per section it prints (canvas Export). A section the PDF
 * leaves out (no spending to analyse, no transactions) isn't listed, and neither is what the
 * ledger doesn't track.
 */
export function exportContents(
  report: ReportHtmlData,
  {
    tracksIncome,
    tracksBudget,
  }: Pick<LedgerView, "tracksIncome" | "tracksBudget"> = {
    tracksIncome: true,
    tracksBudget: true,
  },
): ExportContent[] {
  const { summary } = report;
  const items: ExportContent[] = [];

  const income =
    summary.incomePaise > 0 ? `${formatINR(summary.incomePaise)} income` : "No income";
  const budget =
    summary.budgetPaise !== null && summary.budgetPaise > 0
      ? `${formatINR(summary.budgetPaise)} budget`
      : "No budget";
  if (tracksIncome && tracksBudget) {
    items.push({ title: "Income and budget", sub: `${income} · ${budget}` });
  } else if (tracksIncome) {
    items.push({ title: "Income", sub: income });
  } else if (tracksBudget) {
    items.push({ title: "Budget", sub: budget });
  } else {
    items.push({
      title: "Total spent",
      sub: `${formatINR(summary.spentPaise)} spent`,
    });
  }

  const split = report.incomeSplit !== null;
  const byCategory = report.categories.length > 0;
  if (split || byCategory) {
    const sub =
      split && byCategory
        ? "Income vs spent, by category"
        : split
          ? "Income vs spent"
          : "By category";
    items.push({ title: "Spending analysis", sub });
  }

  const expenses = report.statement.filter((row) => row.kind === "debit").length;
  const incomes = report.statement.length - expenses;
  if (expenses + incomes > 0) {
    const parts = [
      expenses > 0 ? plural(expenses, "expense", "expenses") : null,
      incomes > 0 ? plural(incomes, "income", "incomes") : null,
    ].filter(Boolean);
    items.push({ title: "Every transaction", sub: parts.join(" · ") });
  }

  return items;
}
