/*
 * Copy for the Ledgers screens (the list, New ledger, Edit ledger), as pure functions so
 * every state is unit-tested.
 */
import { cycleRepeatLabel } from "@/components/cycles/labels";
import { money } from "@/components/home/labels";
import { cycleRepeat, firstCycleFromPeriod } from "@/domain/cycles";
import { formatDateRange, formatDayMonth } from "@/domain/dates";
import type {
  CalendarDate,
  LedgerOverview,
  LedgerSwitches,
  Period,
} from "@/types";

export const LEDGERS_HINT = "Tap a ledger to change it.";

export const TRACKS_NOTE =
  "Turning something off hides it; nothing is deleted.";

/** Manage's Ledgers row: "Personal · Only you", or "2 ledgers · Personal active". */
export function ledgersRowCaption(ledgers: readonly LedgerOverview[]): string {
  if (ledgers.length === 1) return `${ledgers[0].ledger.name} · Only you`;
  const active = ledgers.find((l) => l.isActive)?.ledger.name;
  const count = `${ledgers.length} ledgers`;
  return active ? `${count} · ${active} active` : count;
}

/** What a ledger tracks: "Cycles, income, budget", "Budget"; null with everything off. */
export function tracksLabel(switches: LedgerSwitches): string | null {
  const parts = [
    switches.usesCycles ? "cycles" : null,
    switches.tracksIncome ? "income" : null,
    switches.tracksBudget ? "budget" : null,
  ].filter((part) => part !== null);
  if (parts.length === 0) return null;
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A period's dates: "3 Dec – 9 Dec", or "From 3 Dec" with no end. */
export function periodLabel({ startDate, endDate }: Period): string {
  return endDate === null
    ? `From ${formatDayMonth(startDate)}`
    : formatDateRange(startDate, endDate);
}

/**
 * A row's caption on Ledgers: "Only on this phone · Cycles, income, budget" (Personal),
 * "Not shared · Cycles, budget", "Not shared · 3 Dec – 9 Dec · Budget" (Cycles off), or
 * "Ended 30 Nov · Not shared".
 */
export function ledgerRowCaption({
  ledger,
  period,
  hasEnded,
}: LedgerOverview): string {
  const place = ledger.isPersonal ? "Only on this phone" : "Not shared";
  if (hasEnded && period?.endDate) {
    return `Ended ${formatDayMonth(period.endDate)} · ${place}`;
  }
  return [
    place,
    !ledger.usesCycles && period ? periodLabel(period) : null,
    tracksLabel(ledger),
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

/** A row's caption in the switcher: "Only you · 30 Nov – 29 Dec", "Ended 30 Nov · only you". */
export function ledgerSwitchCaption({
  period,
  hasEnded,
}: LedgerOverview): string {
  if (hasEnded && period?.endDate) {
    return `Ended ${formatDayMonth(period.endDate)} · only you`;
  }
  return period ? `Only you · ${periodLabel(period)}` : "Only you";
}

/** A row's caption in "Add to": "Only you", "Only you · ends 9 Dec" (a period with an end). */
export function ledgerTargetCaption({
  ledger,
  period,
  hasEnded,
}: LedgerOverview): string {
  if (ledger.usesCycles || !period?.endDate) return "Only you";
  return `Only you · ${hasEnded ? "ended" : "ends"} ${formatDayMonth(period.endDate)}`;
}

/** The snackbar after adding to a ledger the tabs aren't showing: "Added to Goa trip". */
export function addedToLedgerMessage(name: string): string {
  return `Added to ${name}`;
}

/** The snackbar after an edit that changed the entry's ledger: "Moved to Goa trip". */
export function movedToLedgerMessage(name: string): string {
  return `Moved to ${name}`;
}

export const ADD_TO_TITLE = "Add to";
export const ADD_TO_SUBTITLE = "Ledgers you can add to today";

export const CYCLES_OFF_CAPTION =
  "Off: one period with a start and an optional end date";

/** The Cycles switch while it's on: "Repeats monthly · now 30 Nov – 29 Dec". */
export function cyclesOnCaption(
  { ledger, period }: LedgerOverview,
  today: CalendarDate,
): string {
  if (!period) return "Each cycle repeats the one before it";
  if (ledger.usesCycles) {
    // A ledger with Cycles on always has an end date here.
    const { startDate, endDate } = period;
    if (endDate === null) return "Each cycle repeats the one before it";
    const range = { startDate, endDate };
    return `${cycleRepeatLabel(cycleRepeat(range, ledger.cycleStartDay))} · now ${formatDateRange(startDate, endDate)}`;
  }
  // Being turned on: cycles carry on from the period's range.
  if (period.startDate > today) return "Each cycle repeats the one before it";
  const { cycle, repeat } = firstCycleFromPeriod(
    period,
    today,
    ledger.cycleStartDay,
  );
  return `${cycleRepeatLabel(repeat)} · from ${formatDateRange(cycle.startDate, cycle.endDate)}`;
}

const INCOME_ABOUT = "Compare spending with the money that came in";
const BUDGET_ABOUT = "A soft ceiling that only warns";

/** The Income switch: "₹48,000 this cycle", or what income is for while it's off. */
export function incomeCaption(
  overview: LedgerOverview | null,
  form: LedgerSwitches,
): string {
  if (!overview || !form.tracksIncome || overview.incomePaise === 0) {
    return INCOME_ABOUT;
  }
  const amount = money(overview.incomePaise);
  return form.usesCycles ? `${amount} this cycle` : `${amount} so far`;
}

/**
 * The Budget switch: "₹45,000 this cycle · a soft ceiling". Without cycles the amount is in
 * the Budget field below, so it says what a budget is.
 */
export function budgetCaption(
  overview: LedgerOverview | null,
  form: LedgerSwitches,
): string {
  if (!overview?.period || !form.tracksBudget || !form.usesCycles) {
    return BUDGET_ABOUT;
  }
  const { budgetPaise } = overview.period;
  return budgetPaise === null
    ? "No budget this cycle"
    : `${money(budgetPaise)} this cycle · a soft ceiling`;
}

/** The note under the dates with Cycles off: what the end date does. */
export function periodNote(
  name: string,
  endDate: CalendarDate | null,
  today: CalendarDate,
): string {
  const ledger = name.trim() || "This ledger";
  if (endDate === null) {
    return `Without an end date, ${name.trim() || "this ledger"} stays open. You can add one any time.`;
  }
  const end = formatDayMonth(endDate);
  return endDate < today
    ? `${ledger} ended on ${end}. Move the end date to today or later to reopen it.`
    : `${ledger} ends on its own after ${end}. You can move the end date any time, even after it has passed.`;
}

/** Why Cycles can't be turned on yet: today must have a cycle. */
export function cyclesTooEarlyMessage(startDate: CalendarDate): string {
  return `Cycles can't start before ${formatDayMonth(startDate)}`;
}

export function turnOffCyclesDescription(name: string, cycle: Period): string {
  return `${name} stops repeating. This cycle, ${periodLabel(cycle)}, becomes its only period. Nothing is deleted.`;
}

export function deleteLedgerTitle(name: string): string {
  return `Delete ${name}?`;
}

export function deleteLedgerDescription(
  name: string,
  usesCycles: boolean,
): string {
  const what = usesCycles
    ? `${name}, its cycles and every expense in it`
    : `${name} and every expense in it`;
  return `${what} are deleted. Your other ledgers stay as they are.`;
}

export function ledgerCreatedMessage(name: string): string {
  return `${name.trim()} created`;
}

export function ledgerDeletedMessage(name: string): string {
  return `${name} deleted`;
}
