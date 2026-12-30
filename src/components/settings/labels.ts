/*
 * Copy for Manage, Settings and their sub-screens, as pure functions so
 * every state is unit-tested.
 */
import { money } from "@/components/home/labels";
import { cycleRepeatLabel } from "@/components/cycles/labels";
import { periodLabel } from "@/components/ledgers/labels";
import {
  formatDateRange,
  formatClockTime,
  formatDayMonth,
  formatRelativeDay,
  toCalendarDate,
} from "@/domain/dates";
import type {
  DriveBackupState,
  CycleEndChange,
  CycleRepeat,
  LedgerView,
  Paise,
  Period,
  ThemePreference,
} from "@/types";

/** A budget row's value: "₹30,000", or "Not set" without one. */
export function budgetValue(budgetPaise: Paise | null): string {
  return budgetPaise === null ? "Not set" : money(budgetPaise);
}

/** The label over this cycle's rows: "This cycle · 25 Oct – 24 Nov"; with Cycles off, the dates. */
export function thisCycleLabel(cycle: Period, usesCycles = true): string {
  return usesCycles ? `This cycle · ${periodLabel(cycle)}` : periodLabel(cycle);
}

/** The About row's value: "v1.0.0". */
export function versionLabel(version: string | undefined): string {
  return version ? `v${version}` : "";
}

/** The Cycle row's caption: "25 Oct – 24 Nov · Repeats monthly". */
export function cycleRowCaption(
  cycle: Period | undefined,
  repeat: CycleRepeat | undefined,
): string {
  return [
    cycle ? periodLabel(cycle) : null,
    repeat ? cycleRepeatLabel(repeat) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The Cycle screen's "Repeats" row value: "Monthly", "Every 45 days". */
export function repeatValue(repeat: CycleRepeat): string {
  return repeat.kind === "monthly"
    ? "Monthly"
    : `Every ${repeat.days} ${repeat.days === 1 ? "day" : "days"}`;
}

type Tracks = Pick<LedgerView, "tracksIncome" | "tracksBudget">;
const TRACKS_BOTH: Tracks = { tracksIncome: true, tracksBudget: true };

/** The Income & budget row and screen: named after what the ledger tracks; null with both off. */
export function incomeBudgetTitle({
  tracksIncome,
  tracksBudget,
}: Tracks): string | null {
  if (tracksIncome) return tracksBudget ? "Income & budget" : "Income";
  return tracksBudget ? "Budget" : null;
}

/** The Income & budget row's caption: "Income ₹46,000 · Budget ₹30,000" (this cycle). */
export function incomeBudgetRowCaption(
  incomePaise: Paise,
  budgetPaise: Paise | null,
  { tracksIncome, tracksBudget }: Tracks = TRACKS_BOTH,
): string {
  const budget =
    budgetPaise === null ? "No budget" : `Budget ${money(budgetPaise)}`;
  return [
    tracksIncome ? `Income ${money(incomePaise)}` : null,
    tracksBudget ? budget : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The Categories row's caption: "9 categories", "9 categories · 2 hidden". */
export function categoriesRowCaption(total: number, hidden: number): string {
  const count = `${total} ${total === 1 ? "category" : "categories"}`;
  return hidden > 0 ? `${count} · ${hidden} hidden` : count;
}

export const THEME_LABELS = {
  light: "Light",
  dark: "Dark",
  system: "System",
} as const satisfies Record<ThemePreference, string>;

/**
 * The Cycle end date sheet's preview of a change: this cycle with its new end, the next
 * cycle, how it repeats, and the note under the card.
 */
export function cycleEndPreview(change: CycleEndChange): {
  thisCycle: string;
  next: string;
  repeat: string;
  note: string;
} {
  return {
    thisCycle: formatDateRange(
      change.current.startDate,
      change.current.endDate,
    ),
    next: formatDateRange(change.next.startDate, change.next.endDate),
    repeat: cycleRepeatLabel(change.repeat),
    note: change.endedEarly
      ? "This cycle ends yesterday, so a new one starts today. It repeats this cycle's range from before. Past cycles keep their dates."
      : "Later cycles repeat this range. Past cycles keep their dates.",
  };
}

/** "Cycle history" row's value: "5 cycles", "1 cycle". */
export function cycleCountLabel(count: number): string {
  return `${count} ${count === 1 ? "cycle" : "cycles"}`;
}

/**
 * When a backup was made: "Today, 9:30 am", "Yesterday, 9:30 am", "26 Nov 2026, 9:30 am".
 */
export function backupTimeLabel(at: Date, now: Date): string {
  const day = toCalendarDate(at);
  const relative = formatRelativeDay(day, toCalendarDate(now));
  const date =
    relative === formatDayMonth(day)
      ? `${relative} ${day.slice(0, 4)}`
      : relative;
  return `${date}, ${formatClockTime(at)}`;
}

/** A file size: "512 B", "48 KB", "1.2 MB". */
export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/**
 * "Backup & restore" row's summary on Settings: "Back up to Google Drive" until an account
 * is connected, then "Backing up…", "Last backup Today, 9:30 am" or "Not backed up yet".
 */
export function backupRowCaption(state: DriveBackupState, now: Date): string {
  if (!state.accountEmail) return "Back up to Google Drive";
  if (state.status === "running") return "Backing up…";
  if (state.status === "failed") return "Last backup failed";
  if (state.lastBackupAt) {
    return `Last backup ${backupTimeLabel(state.lastBackupAt, now)}`;
  }
  return "Not backed up yet";
}
