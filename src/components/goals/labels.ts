/*
 * Copy for the Goals list, the goal sheet and the Settings row, as pure functions so every
 * state is unit-tested.
 */
import { nextCategoryColor } from "@/domain/categories";
import {
  formatDayMonth,
  formatDayMonthYear,
  formatMonthYear,
} from "@/domain/dates";
import { formatINR } from "@/domain/money";
import type {
  CalendarDate,
  CategoryColor,
  CategoryIcon,
  ClosedCycleGoal,
  CycleCloseSummary,
  GoalNotice,
  GoalStatus,
  GoalTab,
  GoalView,
  Paise,
  SegmentOption,
} from "@/types";

/** The goal sheet's icon grid (canvas Goal sheet): two rows of seven. */
export const GOAL_ICON_CHOICES: readonly CategoryIcon[] = [
  "sack",
  "bank",
  "invest",
  "home",
  "car",
  "bike",
  "plane",
  "phone",
  "laptop",
  "school",
  "gift",
  "medkit",
  "game",
  "flag",
];

/** A new goal's icon (canvas New goal). */
export const NEW_GOAL_ICON: CategoryIcon = "flag";

/** The hue a new goal starts from when no goal uses it yet (canvas New goal). */
const FIRST_GOAL_COLOR: CategoryColor = "violet";

/**
 * The line under Already saved. A goal counts from the cycle it was created in, so the
 * starting amount is what was saved before it: "this cycle" while that's still running,
 * its start date afterwards ("before 25 Oct").
 */
export function startingHint(
  countsFrom: CalendarDate | null,
  currentStart: CalendarDate | null,
): string {
  const before =
    countsFrom === null || countsFrom === currentStart
      ? "this cycle"
      : formatDayMonth(countsFrom);
  return `Money you'd saved before ${before}. What you save from then on is added as each cycle ends.`;
}

/** The empty Goals screen. */
export const GOALS_EMPTY_TITLE = "No goals yet";
export const GOALS_EMPTY_DESCRIPTION =
  "Saving for a phone, a trip or a safety net? What you save each cycle counts toward it.";

/**
 * A new goal's colour: violet while no goal uses it, then the first hue (from violet on) no
 * goal uses, or the least used one.
 */
export function newGoalColor(
  goals: readonly { color: string }[],
  palette: readonly CategoryColor[],
): CategoryColor {
  const start = Math.max(0, palette.indexOf(FIRST_GOAL_COLOR));
  const rotated = [...palette.slice(start), ...palette.slice(0, start)];
  return nextCategoryColor(goals, rotated);
}

/** Whole rupees, as goal cards show them: ₹92,062. */
export function goalAmount(paise: Paise): string {
  return formatINR(paise, { decimals: "never" });
}

/** The card's caption: "By 30 Jun 2027" or "No target date". */
export function goalTargetCaption(targetDate: CalendarDate | null): string {
  return targetDate ? `By ${formatDayMonthYear(targetDate)}` : "No target date";
}

/**
 * Saved ÷ target as a whole percent, rounded down so 100% means reached; never below 0 and
 * not capped (a goal can go past its target until it's marked achieved).
 */
export function goalPercent(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio) || ratio <= 0) return "0%";
  return `${Math.floor(ratio * 100)}%`;
}

/** "~6 cycles · Apr 2027". */
function cyclesLabel(count: number, finishDate: CalendarDate): string {
  const cycles = count === 1 ? "~1 cycle" : `~${count} cycles`;
  return `${cycles} · ${formatMonthYear(finishDate)}`;
}

/**
 * The status under an active goal's bar. With a target date: On track or Behind against the
 * average savings. Without one: how many cycles it takes at that pace. Neutral wording when
 * there's no history or no savings yet.
 */
export function goalStatus(
  view: Pick<GoalView, "progress" | "finish" | "track"> & {
    goal: { targetDate: CalendarDate | null };
  },
): GoalStatus | null {
  if (view.progress.reached)
    return { label: "Target reached", tone: "success" };
  if (view.goal.targetDate) {
    switch (view.track) {
      case "on-track":
        return { label: "On track", tone: "success" };
      case "behind":
        return { label: "Behind", tone: "warning" };
      case "reached":
        return { label: "Target reached", tone: "success" };
      case "unknown":
        return { label: "Not enough data yet", tone: "neutral" };
      default:
        return null;
    }
  }
  const { finish } = view;
  if (!finish) return null;
  switch (finish.kind) {
    case "cycles":
      return {
        label: cyclesLabel(finish.cyclesNeeded, finish.finishDate),
        tone: "neutral",
      };
    case "no-history":
      return { label: "Not enough data yet", tone: "neutral" };
    case "no-savings":
      return { label: "No savings yet", tone: "neutral" };
    case "too-far":
      return { label: "Far off at this pace", tone: "neutral" };
    case "reached":
      return { label: "Target reached", tone: "success" };
    case "achieved":
      return null;
  }
}

/** An achieved goal's caption: "₹65,000 · Aug 2026" (what it reached, and when). */
export function achievedGoalCaption(
  savedPaise: Paise,
  achievedOn: CalendarDate,
): string {
  return `${goalAmount(savedPaise)} · ${formatMonthYear(achievedOn)}`;
}

/** A section label with its count: "ACTIVE · 3". */
export function goalSectionLabel(title: string, count: number): string {
  return `${title} · ${count}`;
}

/** The Goals screen's segmented control: "Active · 3" | "Achieved · 1". */
export function goalTabOptions(
  active: number,
  achieved: number,
): SegmentOption<GoalTab>[] {
  return [
    { value: "active", label: goalSectionLabel("Active", active) },
    { value: "achieved", label: goalSectionLabel("Achieved", achieved) },
  ];
}

/** A Goals tab with nothing in it (there are goals, just none in this tab). */
export const GOAL_TAB_EMPTY: Record<GoalTab, { title: string; hint: string }> =
  {
    active: {
      title: "No active goals",
      hint: "Every goal is achieved. Add a new one with + at the top.",
    },
    achieved: {
      title: "Nothing achieved yet",
      hint: "Goals you mark as achieved show up here.",
    },
  };

/** The Settings row: "2 active · 1 achieved", or "No goals yet". */
export function goalsRowCaption(active: number, achieved: number): string {
  const parts: string[] = [];
  if (active > 0) parts.push(`${active} active`);
  if (achieved > 0) parts.push(`${achieved} achieved`);
  return parts.length > 0 ? parts.join(" · ") : GOALS_EMPTY_TITLE;
}

/** Screen readers: "Emergency fund, 61%, ₹92,062 of ₹1,50,000, Behind, pinned to Home". */
export function goalCardLabel(parts: {
  name: string;
  percent: string;
  savedPaise: Paise;
  targetPaise: Paise;
  status: string | null;
  pinned: boolean;
}): string {
  return [
    parts.name,
    parts.percent,
    `${goalAmount(parts.savedPaise)} of ${goalAmount(parts.targetPaise)}`,
    parts.status,
    parts.pinned ? "pinned to Home" : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** The snackbar after adding one: "New phone added". */
export function goalAddedMessage(name: string): string {
  return `${name.trim()} added`;
}

/** The snackbar after "Mark as achieved": "New phone moved to Achieved". */
export function goalAchievedMessage(name: string): string {
  return `${name} moved to Achieved`;
}

/** The confirmation before "Mark as achieved": "Mark New phone as achieved?". */
export function markAchievedTitle(name: string): string {
  return `Mark ${name} as achieved?`;
}

/**
 * Under it: marking closes the goal with its money in it, so anything wanted back is taken
 * out first. "₹83,400 stays in this goal. …"
 */
export function markAchievedDescription(savedPaise: Paise): string {
  return `${goalAmount(savedPaise)} stays in this goal. If you want any of it back in your savings, take it out first. You can reopen the goal later.`;
}

/** The snackbar after "Reopen goal": "New phone moved back to Active". */
export function goalReopenedMessage(name: string): string {
  return `${name} moved back to Active`;
}

/** An achieved goal's block on its detail screen (canvas Goal detail · Achieved). */
export function goalAchievedTitle(achievedOn: CalendarDate): string {
  return `Achieved on ${formatDayMonthYear(achievedOn)}`;
}
export const GOAL_ACHIEVED_HINT =
  "This goal is closed, so money can't be added or taken out. Reopen it to change anything.";

/** The reached block on a goal's detail screen (canvas Goal detail · Target reached). */
export const GOAL_REACHED_TITLE = "You've reached it!";
export const GOAL_REACHED_HINT =
  "Done with it? Marking it moves the goal to Achieved, and new cycles stop counting toward it.";

/** "New phone", "New phone and Bike", "New phone, Bike and Car". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The notification when goals reach their target: one goal names its target and opens the
 * goal; several share one notification that opens Goals.
 */
export function goalReachedNotice(
  goals: readonly { id: string; name: string; targetPaise: Paise }[],
): GoalNotice {
  if (goals.length === 1) {
    const [goal] = goals;
    return {
      title: "Goal reached",
      body: `${goal.name} reached its ${goalAmount(goal.targetPaise)} target.`,
      url: `/goals/${goal.id}`,
    };
  }
  return {
    title: "Goals reached",
    body: `${joinNames(goals.map((goal) => goal.name))} reached their targets.`,
    url: "/goals",
  };
}

/**
 * The notification when a cycle closes: "₹8,200 saved toward 3 goals." opening Goals, or
 * with one goal, "₹8,200 saved toward New phone." opening that goal.
 */
export function cycleClosedNotice(
  summary: CycleCloseSummary<ClosedCycleGoal>,
): GoalNotice {
  const { goals } = summary;
  const amount = goalAmount(summary.savedPaise);
  const [only] = goals;
  return goals.length === 1
    ? {
        title: "Cycle closed",
        body: `${amount} saved toward ${only.name}.`,
        url: `/goals/${only.id}`,
      }
    : {
        title: "Cycle closed",
        body: `${amount} saved toward ${goalsNoun(goals.length)}.`,
        url: "/goals",
      };
}

/** The Goals switch for that notification, and the line under it. */
export const CYCLE_CLOSE_NOTICE_TITLE = "Cycle-end summary";
export const CYCLE_CLOSE_NOTICE_SUBTITLE =
  "A notification with what each cycle saved";

/** The snackbar after deleting one: "Emergency fund deleted". */
export function goalDeletedMessage(name: string): string {
  return `${name} deleted`;
}

/** The delete confirmation's title: "Delete Emergency fund?". */
export function deleteGoalTitle(name: string): string {
  return `Delete ${name}?`;
}

/** The delete confirmation's body (canvas Goals · dialogs). */
export const DELETE_GOAL_DESCRIPTION =
  "The goal, its edited amounts and the money you added to it are removed. Your expenses and income stay as they are.";

function goalsNoun(count: number): string {
  return `${count} ${count === 1 ? "goal" : "goals"}`;
}

/** The bulk delete confirmation's title: "Delete 2 goals?", "Delete 1 goal?". */
export function deleteGoalsTitle(count: number): string {
  return `Delete ${goalsNoun(count)}?`;
}

/** Under it: what goes with the goals, and that expenses and income stay. */
export function deleteGoalsDescription(count: number): string {
  return count === 1
    ? DELETE_GOAL_DESCRIPTION
    : "The goals, their edited amounts and the money you added to them are removed. Your expenses and income stay as they are.";
}

/** The snackbar after a bulk delete: "2 goals deleted", or the one goal's name. */
export function goalsDeletedMessage(names: readonly string[]): string {
  return names.length === 1
    ? goalDeletedMessage(names[0])
    : `${goalsNoun(names.length)} deleted`;
}
