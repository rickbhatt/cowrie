/**
 * Savings goals: pure functions over a goal, its entries and the Personal ledger's cycles.
 *
 * - A finished cycle's saved amount is income − spent (as in `historyTotals`), and 0 when the
 *   cycle had no income or was overspent: overspending isn't taken out of a goal (the money
 *   may not have come from it); a withdrawal records that. It counts toward **every** active
 *   goal; savings aren't split between goals.
 * - Counted cycles: finished cycles that start on or after the goal's `countsFrom` date and
 *   finished before the goal was achieved.
 * - Pauses: with Cycles or Income off on the Personal ledger, goals aren't filled. What was
 *   counted before stays; a cycle that finishes during a pause never counts, also once
 *   filling is back on.
 * - A `cycle` entry replaces one counted cycle's amount for that goal only. It's keyed by
 *   the cycle's start date (entries belong to cycles by date, never by foreign key).
 * - A `manual` entry is a one-off deposit, or a withdrawal (negative).
 * - Progress = starting amount + Σ counted cycles + Σ manual entries. The ratio shown never
 *   goes below 0 (an override or a withdrawal can still be negative) and isn't capped at 1.
 *
 * Projections run forward from the running cycle with the cycle engine, so "N cycles" and
 * the finish date match the cycles the ledger will actually have. Nothing divides by zero:
 * no history or no savings gives a neutral result instead.
 *
 * Callers pass "today" and the ledger's month day. All money is integer paise.
 */

import type {
  CalendarDate,
  CountedCycle,
  CycleCloseSummary,
  CycleRange,
  FinishProjection,
  GoalCycle,
  GoalEntryInput,
  GoalInput,
  GoalPause,
  GoalProgress,
  GoalTrack,
  Paise,
  SavingsPace,
  TargetPlan,
} from "@/types";

import { findCycleForDate, nextCycleAfter } from "./cycles";

export const GOAL_ENTRY_KINDS = ["cycle", "manual"] as const;

/** The pace averages this many of the most recent finished cycles with income. */
export const PACE_CYCLES = 6;

/** Projections stop looking this many cycles ahead (50 years of monthly cycles). */
export const MAX_PROJECTED_CYCLES = 600;

/** What a finished cycle saved toward goals: income − spent, never below 0. */
export function cycleSavings(cycle: GoalCycle): Paise {
  return Math.max(0, cycle.incomePaise - cycle.spentPaise);
}

/**
 * The pauses after filling is turned on or off on `today`. Unchanged when it already was.
 */
export function updateGoalPauses(
  pauses: readonly GoalPause[],
  filling: boolean,
  today: CalendarDate,
): GoalPause[] {
  const open = pauses.some((pause) => pause.to === null);
  if (open !== filling) return [...pauses];
  return filling
    ? pauses.map((pause) =>
        pause.to === null ? { ...pause, to: today } : pause,
      )
    : [...pauses, { from: today, to: null }];
}

/**
 * Pulls the pause that's still on back to a period's new end. With Cycles off on Personal its
 * period was running when the pause began, so an end moved to before that day must not make
 * it look like a cycle that had finished by then.
 */
export function pauseFromPeriodEnd(
  pauses: readonly GoalPause[],
  end: CalendarDate,
): GoalPause[] {
  return pauses.map((pause) =>
    pause.to === null && end < pause.from ? { ...pause, from: end } : pause,
  );
}

/**
 * Whether a cycle finished (its end date passed) during a pause. One that had already
 * finished when the pause began, or is still running when it ends, counts as usual.
 */
export function finishedInPause(
  cycle: { endDate: CalendarDate },
  pauses: readonly GoalPause[],
): boolean {
  return pauses.some(
    ({ from, to }) =>
      cycle.endDate >= from && (to === null || cycle.endDate < to),
  );
}

/**
 * What a cycle that just finished saved toward goals, for the "Cycle closed" notification:
 * its savings and the active goals (not achieved) it counts toward. Null when there's
 * nothing to tell: no income, nothing saved (overspent), or no active goal it counts toward.
 * Overrides aren't applied: a cycle that just finished has none yet.
 */
export function cycleCloseSummary<
  G extends { countsFrom: CalendarDate; achievedOn: CalendarDate | null },
>(cycle: GoalCycle, goals: readonly G[]): CycleCloseSummary<G> | null {
  const savedPaise = cycleSavings(cycle);
  if (savedPaise <= 0) return null;
  const counting = goals.filter(
    (goal) => goal.achievedOn === null && cycle.startDate >= goal.countsFrom,
  );
  return counting.length > 0 ? { savedPaise, goals: counting } : null;
}

/**
 * A new goal's default `countsFrom`: the start of the cycle it's created in, so the first
 * cycle that counts is the first one to finish after the goal exists. With no cycle for that
 * day (it shouldn't happen: today always has a cycle), the day itself.
 */
export function defaultCountsFrom(
  cycles: readonly CycleRange[],
  createdOn: CalendarDate,
): CalendarDate {
  return findCycleForDate(cycles, createdOn)?.startDate ?? createdOn;
}

/** Whether a cycle that has finished counts toward the goal. */
function countsFinished(goal: GoalInput, cycle: CycleRange): boolean {
  return (
    cycle.startDate >= goal.countsFrom &&
    (goal.achievedOn === null || cycle.endDate < goal.achievedOn)
  );
}

/**
 * The finished cycles that count toward a goal, oldest first, each with its live amount and
 * the amount that counts (the goal's override, if it has one). With several overrides for
 * one cycle the last one wins; the data layer keeps one.
 */
export function countedCycles<C extends GoalCycle>(
  goal: GoalInput,
  cycles: readonly C[],
  entries: readonly GoalEntryInput[],
  today: CalendarDate,
): CountedCycle<C>[] {
  const overrides = new Map<CalendarDate, Paise>();
  for (const entry of entries) {
    if (entry.kind === "cycle") overrides.set(entry.date, entry.amountPaise);
  }
  return cycles
    .filter((cycle) => cycle.endDate < today && countsFinished(goal, cycle))
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
    .map((cycle) => {
      const livePaise = cycleSavings(cycle);
      const override = overrides.get(cycle.startDate);
      return {
        cycle,
        livePaise,
        amountPaise: override ?? livePaise,
        overridden: override !== undefined,
      };
    });
}

/** Where a goal stands: what's saved toward it, what's left, and the counted cycles. */
export function goalProgress<C extends GoalCycle>(
  goal: GoalInput,
  cycles: readonly C[],
  entries: readonly GoalEntryInput[],
  today: CalendarDate,
): GoalProgress<C> {
  const counted = countedCycles(goal, cycles, entries, today);
  const cyclesPaise = sum(counted.map((c) => c.amountPaise));
  const manualPaise = sum(
    entries.filter((e) => e.kind === "manual").map((e) => e.amountPaise),
  );
  const savedPaise = goal.startingPaise + cyclesPaise + manualPaise;
  const reached = savedPaise >= goal.targetPaise;
  return {
    savedPaise,
    startingPaise: goal.startingPaise,
    cyclesPaise,
    manualPaise,
    targetPaise: goal.targetPaise,
    remainingPaise: Math.max(0, goal.targetPaise - savedPaise),
    ratio:
      goal.targetPaise > 0 ? Math.max(0, savedPaise / goal.targetPaise) : null,
    reached,
    counted,
  };
}

/**
 * The savings pace: the average saved per finished cycle with income (an overspent one as
 * 0), over the most recent `PACE_CYCLES` of them. Ledger-wide (savings count toward every goal), so a new goal has a
 * pace from day one. Null with no such cycle yet.
 */
export function savingsPace(
  cycles: readonly GoalCycle[],
  today: CalendarDate,
): SavingsPace | null {
  const recent = cycles
    .filter((cycle) => cycle.endDate < today && cycle.incomePaise > 0)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
    .slice(-PACE_CYCLES);
  if (recent.length === 0) return null;
  return {
    cycleCount: recent.length,
    averagePaise: Math.round(sum(recent.map(cycleSavings)) / recent.length),
  };
}

/**
 * The cycles still to finish that will count toward the goal, from the running one
 * (`current`) on, each repeating the one before. At most `MAX_PROJECTED_CYCLES` are looked at.
 */
function* upcomingCycles(
  goal: GoalInput,
  current: CycleRange,
  monthDay: number,
): Generator<CycleRange> {
  let cycle = current;
  for (let i = 0; i < MAX_PROJECTED_CYCLES; i++) {
    if (cycle.startDate >= goal.countsFrom) yield cycle;
    cycle = nextCycleAfter(cycle, monthDay);
  }
}

/**
 * With a target date: how much to save per cycle to reach it by then. Only cycles that
 * finish on or before the target date help. Null when the goal has no target date.
 */
export function targetPlan(
  goal: GoalInput,
  remainingPaise: Paise,
  current: CycleRange,
  monthDay: number,
): TargetPlan | null {
  if (goal.targetDate === null) return null;
  if (remainingPaise <= 0) return { kind: "reached" };
  if (goal.achievedOn !== null) return { kind: "achieved" };
  let cyclesLeft = 0;
  for (const cycle of upcomingCycles(goal, current, monthDay)) {
    if (cycle.endDate > goal.targetDate) break;
    cyclesLeft += 1;
  }
  if (cyclesLeft === 0) return { kind: "no-cycles-left" };
  return {
    kind: "per-cycle",
    perCyclePaise: Math.ceil(remainingPaise / cyclesLeft),
    cyclesLeft,
  };
}

/** At the current pace: how many more cycles until the target, and when the last one ends. */
export function projectFinish(
  goal: GoalInput,
  remainingPaise: Paise,
  pace: SavingsPace | null,
  current: CycleRange,
  monthDay: number,
): FinishProjection {
  if (remainingPaise <= 0) return { kind: "reached" };
  if (goal.achievedOn !== null) return { kind: "achieved" };
  if (pace === null) return { kind: "no-history" };
  if (pace.averagePaise <= 0) return { kind: "no-savings" };
  const cyclesNeeded = Math.ceil(remainingPaise / pace.averagePaise);
  let seen = 0;
  for (const cycle of upcomingCycles(goal, current, monthDay)) {
    seen += 1;
    if (seen === cyclesNeeded) {
      return { kind: "cycles", cyclesNeeded, finishDate: cycle.endDate };
    }
  }
  return { kind: "too-far" };
}

/**
 * "On track" when the current pace reaches the target by the target date, "Behind" when it
 * doesn't (or can't: no savings, or too far). `unknown` with no pace yet. Null when the goal
 * has no target date.
 */
export function goalTrack(
  goal: GoalInput,
  finish: FinishProjection,
): GoalTrack | null {
  if (goal.targetDate === null) return null;
  switch (finish.kind) {
    case "reached":
      return "reached";
    case "achieved":
    case "no-history":
      return "unknown";
    case "no-savings":
    case "too-far":
      return "behind";
    case "cycles":
      return finish.finishDate <= goal.targetDate ? "on-track" : "behind";
  }
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
