/*
 * Copy for the goal detail screen (canvas Goal detail) and its two sheets (canvas Goal ·
 * Cycle amount, Goal · Add money), as pure functions so every state is unit-tested.
 */
import { wholeRupees } from "@/components/home/labels";
import {
  formatDateRange,
  formatDayMonth,
  formatDayMonthYear,
} from "@/domain/dates";
import type {
  CalendarDate,
  GoalEntry,
  GoalHistoryRow,
  GoalLeftLabel,
  GoalMoneyKind,
  GoalPlanLines,
  GoalView,
  Paise,
  SavingsPace,
  TargetPlan,
} from "@/types";

import { goalAmount } from "./labels";

/** Under the goal's name: "Target ₹1,50,000 · by 27 Jun 2027", "Target ₹80,000 · no date". */
export function goalDetailCaption(
  targetPaise: Paise,
  targetDate: CalendarDate | null,
): string {
  const when = targetDate ? `by ${formatDayMonthYear(targetDate)}` : "no date";
  return `Target ${goalAmount(targetPaise)} · ${when}`;
}

/** Right of "of ₹1,50,000": what's still to save, or how far past the target it is. */
export function goalLeftLabel(
  savedPaise: Paise,
  targetPaise: Paise,
): GoalLeftLabel {
  const over = savedPaise - targetPaise;
  if (over > 0) {
    return { label: `${goalAmount(over)} over target`, reached: true };
  }
  if (over === 0) return { label: "Target reached", reached: true };
  return { label: `${goalAmount(-over)} to go`, reached: false };
}

/**
 * Under the status badge of an active goal that hasn't reached its target (canvas Goal
 * detail): "Save ₹7,243 per cycle to reach it by 27 Jun 2027." (dated goals only), then
 * "You've saved ₹6,852 a cycle on average." With no finished cycle with income, or no
 * savings yet, a neutral line instead (the domain never divides by zero).
 */
export function goalPlanLines(
  view: Pick<GoalView, "achievedOn" | "plan" | "pace"> & {
    goal: { targetDate: CalendarDate | null };
    progress: { reached: boolean };
  },
): GoalPlanLines {
  if (view.achievedOn || view.progress.reached)
    return { plan: null, pace: null };
  return {
    plan: planLine(view.plan, view.goal.targetDate),
    pace: paceLine(view.pace),
  };
}

function planLine(
  plan: TargetPlan | null,
  targetDate: CalendarDate | null,
): string | null {
  if (!plan || !targetDate) return null;
  const by = formatDayMonthYear(targetDate);
  switch (plan.kind) {
    case "per-cycle": {
      const per = plan.cyclesLeft === 1 ? "this cycle" : "per cycle";
      return `Save ${wholeRupees(plan.perCyclePaise)} ${per} to reach it by ${by}.`;
    }
    case "no-cycles-left":
      return `No cycle ends by ${by}. Move the date to keep saving toward it.`;
    case "reached":
    case "achieved":
      return null;
  }
}

function paceLine(pace: SavingsPace | null): string {
  if (!pace) return "Your average shows once a cycle with income ends.";
  if (pace.averagePaise <= 0) return "You haven't saved in your recent cycles.";
  return `You've saved ${wholeRupees(pace.averagePaise)} a cycle on average.`;
}

/** The line under "Show on Home". */
export function pinCaption(
  isPinned: boolean,
  otherPinnedName: string | null,
): string {
  if (isPinned) return "Its progress shows on Home";
  return otherPinnedName
    ? `Shows its progress on Home, in place of ${otherPinnedName}`
    : "Shows its progress on Home";
}

/** The note over the History list. */
export const GOAL_HISTORY_HINT =
  "Each finished cycle's savings count here. Tap one to change it for this goal only.";

/** The note over an achieved goal's History, which can't be changed. */
export const GOAL_CLOSED_HISTORY_HINT =
  "What counted toward this goal until it was achieved.";

/** A signed amount for money added or taken out: "+₹10,000", "−₹2,000". */
export function signedGoalAmount(paise: Paise): string {
  const amount = goalAmount(Math.abs(paise));
  return paise < 0 ? `−${amount}` : `+${amount}`;
}

/**
 * A counted cycle's caption. Edited: what the cycle itself saved ("Cycle saved ₹13,300"),
 * so the change is visible. Otherwise why it added what it did: "Cycle savings",
 * "Overspent by ₹1,200", "No income".
 */
export function cycleRowMeta(
  incomePaise: Paise,
  spentPaise: Paise,
  livePaise: Paise,
  edited: boolean,
): string {
  if (incomePaise <= 0) return "No income";
  if (spentPaise > incomePaise) {
    return `Overspent by ${goalAmount(spentPaise - incomePaise)}`;
  }
  return edited ? `Cycle saved ${goalAmount(livePaise)}` : "Cycle savings";
}

/** "Added money" / "Took out". */
function moneyVerb(amountPaise: Paise): string {
  return amountPaise < 0 ? "Took out" : "Added money";
}

/**
 * A goal's History (canvas Goal detail): the starting amount, then the running cycle, then
 * finished cycles (by end date) and money added or taken out (by day), newest first.
 */
export function goalHistory(
  view: Pick<GoalView, "goal" | "progress" | "deposits" | "running">,
): GoalHistoryRow[] {
  const dated: { date: CalendarDate; order: number; row: GoalHistoryRow }[] =
    [];

  view.progress.counted.forEach((counted) => {
    const { cycle, livePaise, amountPaise, overridden } = counted;
    dated.push({
      date: cycle.endDate,
      // A cycle ending on the day of a deposit sits above it.
      order: 1,
      row: {
        kind: "cycle",
        key: `cycle-${cycle.startDate}`,
        cycle,
        livePaise,
        amountPaise,
        edited: overridden,
        title: formatDateRange(cycle.startDate, cycle.endDate),
        meta: cycleRowMeta(
          cycle.incomePaise,
          cycle.spentPaise,
          livePaise,
          overridden,
        ),
        amount:
          amountPaise < 0
            ? signedGoalAmount(amountPaise)
            : goalAmount(amountPaise),
        tone:
          amountPaise < 0
            ? "negative"
            : amountPaise === 0 && !overridden
              ? "muted"
              : "default",
      },
    });
  });

  view.deposits.forEach((entry) => {
    const note = entry.note?.trim();
    const day = formatDayMonth(entry.date);
    dated.push({
      date: entry.date,
      order: 0,
      row: {
        kind: "deposit",
        key: entry.id,
        entry,
        title: note || moneyVerb(entry.amountPaise),
        meta: note ? `${day} · ${moneyVerb(entry.amountPaise)}` : day,
        amount: signedGoalAmount(entry.amountPaise),
        tone: entry.amountPaise < 0 ? "negative" : "default",
      },
    });
  });

  // Newest first; deposits on one day keep their order, newest first too.
  const rows = dated
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) =>
      a.date !== b.date
        ? a.date < b.date
          ? 1
          : -1
        : a.order !== b.order
          ? b.order - a.order
          : b.index - a.index,
    )
    .map((item) => item.row);

  if (view.running) {
    const { cycle, savedSoFarPaise } = view.running;
    rows.unshift({
      kind: "running",
      key: `running-${cycle.startDate}`,
      title: formatDateRange(cycle.startDate, cycle.endDate),
      meta: "Counts when the cycle ends",
      amount: `${goalAmount(savedSoFarPaise)} so far`,
      tone: "muted",
    });
  }

  // The starting amount comes first: what the goal began with, then everything since.
  const { startingPaise, countsFrom } = view.goal;
  if (startingPaise > 0) {
    rows.unshift({
      kind: "starting",
      key: "starting",
      title: "Starting amount",
      meta: `Already saved as of ${formatDayMonth(countsFrom)}`,
      amount: goalAmount(startingPaise),
      tone: "default",
    });
  }
  return rows;
}

/** What a screen reader says for a History row: "30 Aug – 29 Sep, Edited, Cycle saved ₹13,300, ₹11,300". */
export function historyRowLabel(row: GoalHistoryRow): string {
  const tag =
    row.kind === "running"
      ? "In progress"
      : row.kind === "cycle" && row.edited
        ? "Edited"
        : null;
  return [row.title, tag, row.meta, row.amount].filter(Boolean).join(", ");
}

// ── Cycle amount sheet ──────────────────────────────────────────────────────────────────

/** Under the cycle's dates: "Counted toward Emergency fund". */
export function cycleSheetSubtitle(goalName: string): string {
  return `Counted toward ${goalName}`;
}

/** Under "Saved that cycle": "Only Emergency fund changes. Your other goals still count ₹13,300." */
export function cycleSheetHint(goalName: string, livePaise: Paise): string {
  return `Only ${goalName} changes. Your other goals still count ${goalAmount(livePaise)}.`;
}

/** "Use ₹13,300": puts the cycle back to what it saved. */
export function liveAmountLabel(livePaise: Paise): string {
  return `Use ${goalAmount(livePaise)}`;
}

// ── Add money / Take out sheet ──────────────────────────────────────────────────────────

/** The sheet's title: "Add money", "Take out", or "Edit entry" for one already saved. */
export function moneySheetTitle(kind: GoalMoneyKind, editing: boolean): string {
  if (editing) return "Edit entry";
  return kind === "add" ? "Add money" : "Take out";
}

/**
 * Under the title: the goal's name, and when editing, which kind of entry it is, since the
 * sheet has no Add money / Take out switch ("Money taken out · Trip fund").
 */
export function moneySheetSubtitle(
  kind: GoalMoneyKind,
  editing: boolean,
  goalName: string,
): string {
  if (!editing) return goalName;
  return `${kind === "add" ? "Money added" : "Money taken out"} · ${goalName}`;
}

export const MONEY_NOTE_PLACEHOLDER = "What's this? e.g. Bonus, gift";

/**
 * The most that can be taken out: what's saved toward the goal, not counting the entry
 * being edited (its old amount comes back first). Never below 0.
 */
export function maxWithdrawalPaise(
  savedPaise: Paise,
  editing: Pick<GoalEntry, "amountPaise"> | null,
): Paise {
  return Math.max(0, savedPaise - (editing?.amountPaise ?? 0));
}

/** Under the amount when a withdrawal is more than what's saved. */
export function withdrawalLimitMessage(maxPaise: Paise): string {
  return maxPaise > 0
    ? `You can take out up to ${goalAmount(maxPaise)}`
    : "Nothing saved to take out yet";
}

/** The delete confirmation's body: "Diwali bonus · ₹10,000 on 12 Oct will be removed from Emergency fund." */
export function deleteEntryDescription(
  entry: Pick<GoalEntry, "amountPaise" | "date" | "note">,
  goalName: string,
): string {
  const note = entry.note?.trim();
  const amount = goalAmount(Math.abs(entry.amountPaise));
  const what = note ? `${note} · ${amount}` : amount;
  const verb = entry.amountPaise < 0 ? " taken out" : "";
  return `${what}${verb} on ${formatDayMonth(entry.date)} will be removed from ${goalName}.`;
}

export const DELETE_ENTRY_TITLE = "Delete this entry?";
