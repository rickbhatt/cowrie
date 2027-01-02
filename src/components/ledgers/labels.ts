/*
 * Copy for the Ledgers screens (the list, New ledger, Edit ledger), as pure functions so
 * every state is unit-tested.
 */
import { cycleRepeatLabel } from "@/components/cycles/labels";
import { money } from "@/components/home/labels";
import { cycleRepeat, firstCycleFromPeriod } from "@/domain/cycles";
import {
  daysBetween,
  formatDateRange,
  formatDayMonth,
  toCalendarDate,
} from "@/domain/dates";
import type {
  CalendarDate,
  Invite,
  LedgerOverview,
  LedgerPerson,
  LedgerSwitches,
  Period,
} from "@/types";

export const LEDGERS_HINT = "Tap a ledger to change it.";

export const SHARE_NOTE =
  "Invite up to 5 people to a ledger you own. Sharing needs Cowrie Plus; people you invite join free. Your Personal ledger and your goals are never shared.";

export const TRACKS_NOTE =
  "Turning something off hides it; nothing is deleted.";

/** Manage's Ledgers row: "Personal · Only you", or "2 ledgers · Personal active". */
export function ledgersRowCaption(ledgers: readonly LedgerOverview[]): string {
  if (ledgers.length === 1) return `${ledgers[0].ledger.name} · Only you`;
  const active = ledgers.find((l) => l.isActive)?.ledger.name;
  const count = `${ledgers.length} ledgers`;
  return active ? `${count} · ${active} active` : count;
}

/** The owner and five others (`member_limit` on the server). */
export const MEMBER_LIMIT = 6;

/** "Priya" for "Priya Sharma". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}

function countPeople(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

/** Who's in a ledger: "Only you", "You, Rohan, Priya", or "4 people" past three. */
export function peopleLabel(members: readonly LedgerPerson[]): string {
  if (members.length <= 1) return "Only you";
  if (members.length > 3) return countPeople(members.length);
  const others = members.filter((m) => !m.isYou).map((m) => firstName(m.name));
  return ["You", ...others].join(", ");
}

const ownerOf = (members: readonly LedgerPerson[]): string =>
  firstName(members.find((m) => m.isOwner)?.name ?? "The owner");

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
 * "Shared · 3 people · Cycles, budget", "Shared by Priya · 3 Dec – 9 Dec · Budget" (someone
 * else's, Cycles off), or "Ended 30 Nov · Not shared".
 */
export function ledgerRowCaption({
  ledger,
  isOwner,
  members,
  period,
  hasEnded,
}: LedgerOverview): string {
  const place = ledger.isPersonal
    ? "Only on this phone"
    : !isOwner
      ? `Shared by ${ownerOf(members)}`
      : members.length > 1
        ? `Shared · ${countPeople(members.length)}`
        : "Not shared";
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

/**
 * A row's caption in the switcher: "Only you · 30 Nov – 29 Dec", "You, Rohan · From 3 Dec",
 * "Ended 30 Nov · only you".
 */
export function ledgerSwitchCaption({
  members,
  period,
  hasEnded,
}: LedgerOverview): string {
  const people = peopleLabel(members);
  if (hasEnded && period?.endDate) {
    const who = members.length > 1 ? people : "only you";
    return `Ended ${formatDayMonth(period.endDate)} · ${who}`;
  }
  return period ? `${people} · ${periodLabel(period)}` : people;
}

/** A row's caption in "Add to": "Only you", "4 people · ends 9 Dec" (a period with an end). */
export function ledgerTargetCaption({
  ledger,
  members,
  period,
  hasEnded,
}: LedgerOverview): string {
  const people = peopleLabel(members);
  if (ledger.usesCycles || !period?.endDate) return people;
  return `${people} · ${hasEnded ? "ended" : "ends"} ${formatDayMonth(period.endDate)}`;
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
  /** How many are in it, the user included. */
  people: number,
): string {
  const what = usesCycles
    ? `${name}, its cycles and every expense in it`
    : `${name} and every expense in it`;
  const whose = people > 1 ? ` for all ${people} people` : "";
  return `${what} are deleted${whose}. Your other ledgers stay as they are.`;
}

export function ledgerCreatedMessage(name: string): string {
  return `${name.trim()} created`;
}

export function ledgerDeletedMessage(name: string): string {
  return `${name} deleted`;
}

// ── Members and invites ──────────────────────────────────────────────────────────────────────

export const MEMBERS_NOTE =
  "Everyone can add expenses and edit or delete the ones they added.";

/** Under a member's name: "Owner", "Joined 2 Dec". */
export function memberCaption({ isOwner, joinedAt }: LedgerPerson): string {
  return isOwner
    ? "Owner"
    : `Joined ${formatDayMonth(toCalendarDate(joinedAt))}`;
}

/** Under Invite people: "3 of 6 people", or that there's no room. */
export function inviteRowCaption(people: number): string {
  return people >= MEMBER_LIMIT
    ? `Full: ${people} of ${MEMBER_LIMIT} people`
    : `${people} of ${MEMBER_LIMIT} people`;
}

/** Under the code, with how many are in the ledger: "Works until 13 Dec · 3 spots left". */
export function inviteCaption({ expiresAt }: Invite, people: number): string {
  const left = Math.max(MEMBER_LIMIT - people, 0);
  const spots = `${left || "No"} ${left === 1 ? "spot" : "spots"} left`;
  return `Works until ${formatDayMonth(toCalendarDate(expiresAt))} · ${spots}`;
}

export function inviteNote(name: string): string {
  return `Anyone with the link or the code can join ${name} and add expenses. They can edit and delete only their own.`;
}

export const SIGN_IN_NOTE =
  "Shared ledgers sync through your Google account, so everyone sees the same entries. Your Personal ledger and goals stay on this phone.";

export function removeMemberDescription(person: string, name: string): string {
  const who = firstName(person);
  return `${who} loses access to ${name}. The expenses ${who} added stay in it.`;
}

export function memberRemovedMessage(person: string, name: string): string {
  return `${firstName(person)} removed from ${name}`;
}

export function memberJoinedMessage(person: string, name: string): string {
  return `${firstName(person)} joined ${name}`;
}

export function leaveLedgerDescription({
  ledger,
  members,
}: LedgerOverview): string {
  return `${ledger.name} leaves this phone. The expenses you added stay for the others. To come back, ask ${ownerOf(members)} for a new invite.`;
}

export function removedFromLedgerDescription(
  owner: string,
  name: string,
): string {
  return `${firstName(owner)} removed you from ${name}, so it’s no longer on this phone. Your other ledgers are as they were.`;
}

/** Under the ledger's name for a member: "Owned by Priya · you joined 4 Dec". */
export function ownedByCaption(members: readonly LedgerPerson[]): string {
  const you = members.find((m) => m.isYou);
  const owned = `Owned by ${ownerOf(members)}`;
  return you
    ? `${owned} · you joined ${formatDayMonth(toCalendarDate(you.joinedAt))}`
    : owned;
}

export function onlyOwnerNote(members: readonly LedgerPerson[]): string {
  return `Only ${ownerOf(members)}, the owner, can change these.`;
}

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

/** A period's end from today: "Ends in 3 days", "Ends today", "Ended 9 Dec", "No end date". */
export function periodEndCaption(
  endDate: CalendarDate | null,
  today: CalendarDate,
): string {
  if (endDate === null) return "No end date";
  const left = daysBetween(today, endDate);
  if (left < 0) return `Ended ${formatDayMonth(endDate)}`;
  return left === 0 ? "Ends today" : `Ends in ${days(left)}`;
}

/** What a ledger tracks, for a member, who can't change it: a caption and a value per row. */
export function trackedRows(
  overview: LedgerOverview,
  today: CalendarDate,
): { title: string; caption: string; value: string }[] {
  const { ledger, period } = overview;
  const budgetPaise = period?.budgetPaise ?? null;
  const budget =
    budgetPaise === null
      ? "No budget set"
      : `${money(budgetPaise)} ${ledger.usesCycles ? "this cycle" : "in all"}`;
  const onOff = (on: boolean) => (on ? "On" : "Off");
  return [
    {
      title: "Cycles",
      caption: ledger.usesCycles
        ? cyclesOnCaption(overview, today)
        : "One period",
      value: onOff(ledger.usesCycles),
    },
    ...(!ledger.usesCycles && period
      ? [
          {
            title: "Dates",
            caption: periodEndCaption(period.endDate, today),
            value: periodLabel(period),
          },
        ]
      : []),
    {
      title: "Income",
      caption: ledger.tracksIncome
        ? incomeCaption(overview, ledger)
        : "Not tracked",
      value: onOff(ledger.tracksIncome),
    },
    {
      title: "Budget",
      caption: ledger.tracksBudget ? budget : "Not tracked",
      value: onOff(ledger.tracksBudget),
    },
  ];
}

/** Under the avatars before joining: "3 people · 3 Dec – 9 Dec". */
export function previewCaption(people: number, period: Period | null): string {
  return period
    ? `${countPeople(people)} · ${periodLabel(period)}`
    : countPeople(people);
}

/** After joining; `arrived` is false when the ledger isn't on this phone yet. */
export function joinedMessage(name: string, arrived: boolean): string {
  return arrived
    ? `You joined ${name}`
    : `You joined ${name}. It shows up once it has synced.`;
}
