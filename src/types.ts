/**
 * Every shared type in the app lives here. Import them with `import type { … } from "@/types"`.
 * Sections follow the module each type describes.
 */

import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import type { VariantProps } from "class-variance-authority";
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import type { ComponentProps, ComponentRef, ReactNode, Ref } from "react";
import type { ColorValue, TextInput as RNTextInput } from "react-native";

import type { ICON_FAMILIES } from "@/components/dynamic-icon";
import type {
  StyledPressableScale,
  buttonVariants,
} from "@/components/ui/button";
import type { SIZES } from "@/components/ui/icon-tile";
import type { categories } from "@/db/models/categories.models";
import type { cycles } from "@/db/models/cycles.models";
import type { expenses } from "@/db/models/expenses.models";
import type { goalEntries, goals } from "@/db/models/goals.models";
import type { incomes } from "@/db/models/incomes.models";
import type { ledgerMembers, ledgers } from "@/db/models/ledgers.models";
import type { SETTING_KEYS, settings } from "@/db/models/settings.models";
import type { syncOutbox } from "@/db/models/sync.models";
import type { users } from "@/db/models/users.models";
import type { listExpenses } from "@/db/queries/expenses.queries";
import type * as schema from "@/db/schema";
import type {
  CATEGORY_ICON_KEYS,
  LEDGER_ICON_KEYS,
  LEDGER_ROLES,
  PAYMENT_METHODS,
  SYNCED_TABLES,
} from "@/domain/entries";
import type { GOAL_ENTRY_KINDS } from "@/domain/goals";
import type { CATEGORY_COLORS } from "@/theme/categories";
import type { COLORS } from "@/theme/colors";
import type { ICONS } from "@/theme/icons";
import type { TYPE_SCALE } from "@/theme/typography";

// ── domain/analytics ──────────────────────────────────────────────────────────────────────

/** The fields analytics needs from an expense. Rows with more fields pass straight in. */
export type AnalyticsExpense = {
  id: string;
  amountPaise: Paise;
  date: CalendarDate;
  categoryId: string;
  paymentMethod: PaymentMethod;
};

/** The fields analytics needs from an income entry. */
export type AnalyticsIncome = { amountPaise: Paise; date: CalendarDate };

export type CycleStatus = "upcoming" | "running" | "finished";

// ─── Summary ────────────────────────────────────────────────────────────────

/** Income, spending and what's left over a range. */
export type Totals = {
  incomePaise: Paise;
  spentPaise: Paise;
  /** Income minus spending (negative when overspent); null with no income. */
  leftPaise: Paise | null;
  /** Spending ÷ income ("Spent of income"); null with no income. */
  spentOfIncome: number | null;
  /** (Income − spending) ÷ income; null with no income. Negative when overspent. */
  savingsRate: number | null;
};

export type MoneyDelta = {
  changePaise: Paise;
  /** Change ÷ the earlier amount (0.06 = up 6%); null when the earlier amount is zero. */
  ratio: number | null;
};

export type SummaryDeltas = {
  income: MoneyDelta;
  spent: MoneyDelta;
  /** Null unless both sides have income. */
  left: MoneyDelta | null;
  /** Change in savings rate as a ratio (−0.01 = down 1 pt); null unless both have income. */
  savingsRate: number | null;
};

export type CycleSummary = Totals & {
  status: CycleStatus;
  /** Null for a period with no end date. */
  daysInCycle: number | null;
  /** Days so far, counting today. */
  daysElapsed: number;
  /** Days left after today; null for a period with no end date. */
  daysLeft: number | null;
  /** Against the previous cycle's totals; null when there's no previous cycle. */
  deltas: SummaryDeltas | null;
  projection: Projection;
};

export type CycleSummaryInput = {
  cycle: Period;
  /** The cycle right before it, if any. */
  previous?: CycleRange | null;
  today: CalendarDate;
  expenses: readonly AnalyticsExpense[];
  incomes: readonly AnalyticsIncome[];
};

// ─── Projection ─────────────────────────────────────────────────────────────

export type Projection =
  /** Day 4 onwards of the running cycle. */
  | { kind: "ready"; projectedPaise: Paise }
  /** Days 1–3, or a cycle that hasn't started: "Not enough data yet". */
  | { kind: "not-enough-data" }
  /** Finished cycles have actual figures, not a projection. */
  | { kind: "finished" }
  /** A period with no end date (Cycles off): there's nothing to project to. */
  | { kind: "open-ended" };

// ─── Budget and cycle progress ──────────────────────────────────────────────

export type BudgetStatus =
  /** The cycle has no budget. */
  | { kind: "none" }
  /** Spending is past the budget: "Over by ₹1,450". */
  | { kind: "over"; overPaise: Paise }
  /** Running, days 1–3: "Not enough data yet". */
  | { kind: "not-enough-data" }
  /** Running, projected to stay within the budget: "On track for ₹27,800". */
  | { kind: "on-track"; projectedPaise: Paise }
  /** Running, projected past the budget but not there yet: "Heading to ₹31,200". */
  | { kind: "heading-over"; projectedPaise: Paise }
  /** Within the budget, finished or in a period with no end date: "Under by ₹2,000". */
  | { kind: "under"; underPaise: Paise };

/** How much of a budget is used. Both null without a budget. */
export type BudgetUse = {
  /** Budget minus spending (negative once over). */
  leftPaise: Paise | null;
  /** Spending ÷ budget ("Spent of budget"). */
  spentOfBudget: number | null;
};

export type CycleProgress = {
  /** Days left counting today ("9 days left"); 0 once the cycle is over. */
  daysLeftWithToday: number;
  /**
   * Share of the cycle already over: whole days before today ÷ days in cycle (day 23 of 31
   * is 22 ÷ 31 = 71%). 1 once finished, 0 before the start.
   */
  elapsedShare: number;
};

// ─── Categories ─────────────────────────────────────────────────────────────

export type CategoryShare = {
  categoryId: string;
  amountPaise: Paise;
  /** Number of expenses. */
  count: number;
  /** Share of the range's spending. */
  shareOfSpending: number;
  /** Share of the range's income; null with no income. */
  shareOfIncome: number | null;
};

export type CycleAmount<C extends CycleRange> = {
  cycle: C;
  amountPaise: Paise;
};

// ─── Daily spending ─────────────────────────────────────────────────────────

export type DailySpendingDay = {
  date: CalendarDate;
  /** 1-based day of the cycle. */
  day: number;
  amountPaise: Paise;
  isToday: boolean;
  /** After today: no spending yet (the chart shows projected bars). */
  isFuture: boolean;
};

export type DailySpending = {
  days: DailySpendingDay[];
  /** Spent so far ÷ days elapsed, rounded; null before the cycle starts. */
  averagePaise: Paise | null;
  /** Set when `days` holds only the latest this many days: the period is too long to chart. */
  lastDays: number | null;
};

// ─── Cycle trend and history ────────────────────────────────────────────────

export type CycleTrendPoint<C extends CycleRange> = {
  cycle: C;
  status: CycleStatus;
  incomePaise: Paise;
  spentPaise: Paise;
  /** Running cycle from day 4: where spending is heading. Null otherwise. */
  projectedPaise: Paise | null;
};

export type HistoryTotals = {
  /** Finished cycles that had income: the ones the totals cover. */
  cycleCount: number;
  /** Saved across those cycles (can be negative). */
  savedPaise: Paise;
  /** Income across those cycles. */
  incomePaise: Paise;
  /** Saved ÷ income across those cycles; null when there are none. */
  savingsRate: number | null;
};

/** What was spent across the finished cycles (history with Income off). */
export type HistorySpending = {
  cycleCount: number;
  spentPaise: Paise;
  /** Rounded to the paisa; null with no finished cycle. */
  averagePaise: Paise | null;
};

/** One cycle's status and totals, as the history lists them. */
export type HistoryCycle = {
  status: CycleStatus;
  incomePaise: Paise;
  spentPaise: Paise;
};

// ─── Payment methods and top expenses ───────────────────────────────────────

export type PaymentMethodShare = {
  method: PaymentMethod;
  amountPaise: Paise;
  /** Share of the range's spending. */
  share: number;
};

// ── domain/categories ─────────────────────────────────────────────────────────────────────

/*
 * Category picking for the Add / Edit expense sheet (which categories the quick row shows,
 * the colour a quick-created category gets) and Manage categories (a new category's icon,
 * reordering). Pure functions, no React or DB.
 */

/** The fields these helpers need from a category row. */
export type PickableCategory = { id: string; name: string; color: string };

// ── domain/cycles ─────────────────────────────────────────────────────────────────────────

export type CycleRange = { startDate: CalendarDate; endDate: CalendarDate };

/** A ledger's one period with Cycles off: its end date is optional (null = open-ended). */
export type Period = { startDate: CalendarDate; endDate: CalendarDate | null };

/** A cycle row to create: its dates plus the budget carried into it (null = none). */
export type PlannedCycle = CycleRange & { budgetPaise: Paise | null };

/** How a cycle's range repeats: as a calendar month from a day of the month, or as N days. */
export type CycleRepeat =
  { kind: "monthly"; monthDay: number } | { kind: "days"; days: number };

export type FirstCycle = {
  cycle: CycleRange;
  /** How the cycles after it repeat it. */
  repeat: CycleRepeat;
  /** The ledger's month day to keep (changes only for a monthly range). */
  monthDay: number;
};

export type CycleEndChange = {
  /** The current cycle with its new end (same start). */
  current: CycleRange;
  /** The cycle after it, as it will be created. */
  next: CycleRange;
  /** How `next` (and the cycles after it) repeat. */
  repeat: CycleRepeat;
  /** The ledger's month day after the change (changes only for a monthly range). */
  monthDay: number;
  /**
   * The cycle now ends yesterday, so `next` starts today and must be created now. It repeats
   * the range the cycle had before it was shortened, not the shortened one.
   */
  endedEarly: boolean;
};

// ── domain/dates ──────────────────────────────────────────────────────────────────────────

/**
 * Calendar dates as `YYYY-MM-DD` strings: sortable with plain string comparison and free of
 * time zones. Arithmetic goes through UTC so DST and the device zone never shift a day.
 */

/** A calendar date, `YYYY-MM-DD`. */
export type CalendarDate = string;

export type DateParts = { year: number; month: number; day: number };

// ── domain/entries ────────────────────────────────────────────────────────────────────────

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type LedgerRole = (typeof LEDGER_ROLES)[number];

export type LedgerIcon = (typeof LEDGER_ICON_KEYS)[number];

export type CategoryIcon = (typeof CATEGORY_ICON_KEYS)[number];

// ── domain/expense-list ───────────────────────────────────────────────────────────────────

/** What the list needs from an expense. */
export type ListedExpense = {
  amountPaise: Paise;
  date: CalendarDate;
  note: string | null;
  paymentMethod: string;
  categoryId: string;
  category: { name: string };
};

/**
 * The Expenses filters. An empty list or a null bound means "any". Within a filter the
 * choices are alternatives (Food or Transport); the filters and the search all have to match.
 */
export type ExpenseFilters = {
  categoryIds: readonly string[];
  paymentMethods: readonly PaymentMethod[];
  /** Smallest amount shown, inclusive. */
  minPaise: Paise | null;
  /** Largest amount shown, inclusive. */
  maxPaise: Paise | null;
};

export type DayGroup<T> = {
  date: CalendarDate;
  totalPaise: Paise;
  expenses: T[];
};

// ── domain/goals ──────────────────────────────────────────────────────────────────────────

export type GoalEntryKind = (typeof GOAL_ENTRY_KINDS)[number];

/** The fields goal logic needs from a goal row. */
export type GoalInput = {
  targetPaise: Paise;
  /** Reach it by this date (optional). */
  targetDate: CalendarDate | null;
  /** Already saved when the goal was created. */
  startingPaise: Paise;
  /** Finished cycles starting on or after this date count. */
  countsFrom: CalendarDate;
  /**
   * The day the user marked the goal achieved, or null while it's
   * active. Only cycles that finished before this day count.
   */
  achievedOn: CalendarDate | null;
};

/** The fields goal logic needs from a goal entry. */
export type GoalEntryInput = {
  kind: GoalEntryKind;
  /** A `cycle` entry: the start date of the cycle it overrides. A `manual` entry: its day. */
  date: CalendarDate;
  /** Can be negative (a withdrawal, or a cycle override below 0). */
  amountPaise: Paise;
};

/** A cycle with its totals, as goal logic reads it. */
/**
 * A stretch when goals weren't filled (Cycles or Income off on Personal): the day it was
 * turned off and the day it was back on, null while it's still off.
 */
export type GoalPause = { from: CalendarDate; to: CalendarDate | null };

export type GoalCycle = CycleRange & { incomePaise: Paise; spentPaise: Paise };

/** A finished cycle that counts toward a goal. */
export type CountedCycle<C extends GoalCycle> = {
  cycle: C;
  /** Income − spent, never below 0 (an overspent cycle or one with no income adds 0). */
  livePaise: Paise;
  /** What counts toward the goal: the override when there is one, else the live amount. */
  amountPaise: Paise;
  /** The goal has its own amount for this cycle (a `cycle` entry). */
  overridden: boolean;
};

export type GoalProgress<C extends GoalCycle> = {
  /** Starting amount + counted cycles + manual entries. Can be negative. */
  savedPaise: Paise;
  startingPaise: Paise;
  /** Sum of the counted cycles' amounts. */
  cyclesPaise: Paise;
  /** Sum of the manual deposits and withdrawals. */
  manualPaise: Paise;
  targetPaise: Paise;
  /** Still to save; 0 once the target is reached. */
  remainingPaise: Paise;
  /** Saved ÷ target: never below 0, not capped at 1. Null when the target isn't positive. */
  ratio: number | null;
  reached: boolean;
  /** Oldest first. */
  counted: CountedCycle<C>[];
};

/** Average savings per finished cycle with income: the pace projections use. */
export type SavingsPace = {
  /** Finished cycles with income the average covers (the most recent ones). */
  cycleCount: number;
  /** Rounded to the paisa; can be zero or negative. */
  averagePaise: Paise;
};

/** "Save ₹X per cycle to reach it by <month year>". */
export type TargetPlan =
  | { kind: "reached" }
  /** Achieved: it counts no more cycles. */
  | { kind: "achieved" }
  /** No cycle that still counts finishes by the target date. */
  | { kind: "no-cycles-left" }
  | {
      kind: "per-cycle";
      /** Rounded up to the paisa. */
      perCyclePaise: Paise;
      /** Cycles still to finish by the target date, the running one included. */
      cyclesLeft: number;
    };

/** "At your current pace: ~N cycles (<month year>)". */
export type FinishProjection =
  | { kind: "reached" }
  /** Achieved: it counts no more cycles. */
  | { kind: "achieved" }
  /** No finished cycle with income yet: a neutral message. */
  | { kind: "no-history" }
  /** Saving nothing or less on average: a neutral message. */
  | { kind: "no-savings" }
  /** Further away than `MAX_PROJECTED_CYCLES`. */
  | { kind: "too-far" }
  | {
      kind: "cycles";
      /** Cycles still to finish, the running one included. */
      cyclesNeeded: number;
      /** The end date of the cycle that reaches the target. */
      finishDate: CalendarDate;
    };

/** Against the target date: "On track" / "Behind". `unknown` when there's no pace yet. */
export type GoalTrack = "reached" | "on-track" | "behind" | "unknown";

/** What a cycle that just finished saved toward goals (`cycleCloseSummary`). */
export type CycleCloseSummary<G> = {
  /** Income − spent; always above 0. */
  savedPaise: Paise;
  /** The active goals it counts toward, in the order given; never empty. */
  goals: G[];
};

// ── domain/ledger-view ────────────────────────────────────────────────────────────────────

export type LedgerViewInput = LedgerSwitches & {
  /** The period's end date is set. Only matters with Cycles off: a cycle always ends. */
  hasEndDate: boolean;
};

/** A figure of the summary cards (Home and Insights). */
export type SummaryMetric =
  | "income"
  | "budget"
  | "spent"
  | "left-of-income"
  | "left-of-budget"
  | "savings-rate";

/** The big figure on Home's hero card. */
export type HomeHero = "spent-of-income" | "spent-of-budget" | "total-spent";

export type InsightsSectionKey =
  "daily" | "categories" | "trend" | "payments" | "top-expenses";

/** What screens show for a ledger (`ledgerView`). */
export type LedgerView = {
  /** Repeating cycles, or with Cycles off one period with or without an end date. */
  period: "cycles" | "dated" | "open-ended";
  /** Off: no income UI anywhere, "Add income" prompts included. */
  tracksIncome: boolean;
  /** Off: no budget UI anywhere. */
  tracksBudget: boolean;
  /** The time marker and the days left. Needs an end date. */
  showsTimeElapsed: boolean;
  /** Whether a projection applies at all; it still starts on day 4. */
  showsProjection: boolean;
  home: {
    /** In order; empty when the hero already shows the only figure. */
    cards: SummaryMetric[];
    hero: HomeHero;
    /** The budget line inside the hero card. */
    showsBudgetRow: boolean;
  };
  insights: {
    /** In order. */
    summary: SummaryMetric[];
    /** Changes against the previous cycle. */
    showsDeltas: boolean;
    /** In order. */
    sections: InsightsSectionKey[];
    /** What the category donut can be a share of; one means no toggle. */
    categoryBases: ("spend" | "income")[];
    /** The trend's income line, next to spending. */
    trendShowsIncome: boolean;
  };
  /** Cycle history: savings figures or spending only. Null: no history (Cycles off). */
  history: "savings" | "spending" | null;
};

// ── domain/money ──────────────────────────────────────────────────────────────────────────

/**
 * Money is stored and computed as integer paise (₹1 = 100 paise) and shown as INR with
 * Indian digit grouping: ₹1,25,000. Pure functions, no Intl (Hermes locale data varies).
 */

/** An amount in paise. Always a safe integer. */
export type Paise = number;

export type FormatINROptions = {
  /**
   * "auto" (default) shows paise only when there are some (₹420, ₹420.50);
   * "always" always shows two decimals; "never" rounds to the nearest rupee.
   */
  decimals?: "auto" | "always" | "never";
  /** "always" prefixes positive amounts with "+" (income rows: +₹40,000). */
  sign?: "auto" | "always";
  /** Leave out the ₹ symbol (amount inputs, compact labels). */
  symbol?: boolean;
};

// ── domain/report ─────────────────────────────────────────────────────────────────────────

/** A cycle as the report needs it: its dates and budget (null = none). */
export type ReportCycle = CycleRange & { budgetPaise: Paise | null };

/** The fields a statement row needs from an entry. Rows with more fields pass straight in. */
export type ReportEntry = {
  id: string;
  amountPaise: Paise;
  date: CalendarDate;
  createdAt: Date;
};

export type ReportExpense = AnalyticsExpense & ReportEntry;

export type BuildCycleReportInput<
  C extends ReportCycle,
  E extends ReportExpense,
  I extends ReportEntry,
> = {
  cycle: C;
  /** The ledger's kind of period (default "cycles"); "open-ended" ends on `cycle.endDate` only here. */
  period?: LedgerView["period"];
  /** Whether the ledger tracks income (default true). */
  tracksIncome?: boolean;
  today: CalendarDate;
  expenses: readonly E[];
  incomes: readonly I[];
};

/** The report's summary block. */
export type ReportSummary = {
  /** Whether the dates are a cycle, a ledger's one period, or a period with no end so far. */
  period: LedgerView["period"];
  /** Without it the statement has no Credit and Balance columns. */
  tracksIncome: boolean;
  status: CycleStatus;
  daysInCycle: number;
  /** Days so far, counting today. */
  daysElapsed: number;
  incomePaise: Paise;
  budgetPaise: Paise | null;
  spentPaise: Paise;
  /** Income minus spending (negative when overspent); null with no income. */
  leftPaise: Paise | null;
  /** What `leftPaise` is called: "Saved" once finished, "Left so far" before. */
  leftLabel: string;
  /** Spending ÷ income; null with no income. */
  spentOfIncome: number | null;
  /** (Income − spending) ÷ income; null with no income. */
  savingsRate: number | null;
  /** Spending ÷ budget (1.1 = 110%, over); null with no budget. */
  budgetUsed: number | null;
  budget: BudgetStatus;
  /** Ready from day 4 of the running cycle only. */
  projection: Projection;
};

/** Income divided into spent and left, for the split bar. */
export type IncomeSplit = {
  incomePaise: Paise;
  spentPaise: Paise;
  /** What's left, 0 when overspent. */
  leftPaise: Paise;
  /** Spending past the income, 0 when within it. */
  overspentPaise: Paise;
  /** Spent ÷ income, at most 1. */
  spentShare: number;
  /** Left ÷ income; 0 when overspent. */
  leftShare: number;
};

/** One statement line: an expense is a debit, an income a credit. */
export type StatementRow<E, I> =
  | { kind: "debit"; date: CalendarDate; amountPaise: Paise; entry: E }
  | { kind: "credit"; date: CalendarDate; amountPaise: Paise; entry: I };

export type CycleReport<C, E, I> = {
  cycle: C;
  summary: ReportSummary;
  /** Spending per category, largest first, with its share of spending. */
  categories: CategoryShare[];
  /** Null with no income. */
  incomeSplit: IncomeSplit | null;
  /** Every expense and income in the cycle, oldest first. */
  statement: StatementRow<E, I>[];
};

// ── domain/report-html ────────────────────────────────────────────────────────────────────

/** A category as the PDF shows it: its name and hue key (`categories.color`). */
export type ReportHtmlCategory = { name: string; color: string };

/** What the PDF needs from an expense row. `ExpenseWithCategory` passes straight in. */
export type ReportHtmlExpense = ReportEntry & {
  note: string | null;
  paymentMethod: PaymentMethod;
  category: ReportHtmlCategory;
};

/** What the PDF needs from an income row. `Income` passes straight in. */
export type ReportHtmlIncome = ReportEntry & { note: string | null };

/** The report as the PDF template reads it. `CycleReportData` passes straight in. */
export type ReportHtmlData = Omit<
  CycleReport<ReportCycle, ReportHtmlExpense, ReportHtmlIncome>,
  "categories"
> & {
  categories: (CategoryShare & { category: ReportHtmlCategory })[];
};

/** Manrope weights the PDF uses; each is embedded as its own font face. */
export type ReportFontWeight = 600 | 700 | 800;

export type ReportHtmlAssets = {
  /** The Cowrie logo as a data URI (`data:image/png;base64,...`). */
  logoDataUri: string;
  /** Manrope TTFs as base64, one per weight. */
  fonts: Record<ReportFontWeight, string>;
};

export type ReportHtmlInput = {
  report: ReportHtmlData;
  /** Shown in the header: "Personal · Generated 13 Dec 2026". */
  ledgerName: string;
  /** The day the PDF is made. */
  generatedOn: CalendarDate;
  assets: ReportHtmlAssets;
};

// ── domain/review-prompt ──────────────────────────────────────────────────────────────────

/** What the rating prompt's rule needs to know (see `shouldAskForReview`). */
export type ReviewPromptState = {
  /** The day the app was first opened (the local user's creation). */
  firstLaunch: CalendarDate;
  /** Expenses the user recorded, deleted ones left out. */
  expenseCount: number;
  /** The last day the user was asked; null = never. */
  lastAskedOn: CalendarDate | null;
  /** How many times the user has been asked. */
  askCount: number;
};

// ── components/review ─────────────────────────────────────────────────────────────────────

/** A good moment to ask for a rating: a cycle closed with money saved, or a goal reached. */
export type ReviewMoment = "cycle-saved" | "goal-reached";

// ── components/announcements ──────────────────────────────────────────────────────────────

/** A feature announcement: what the "Got it" sheet on Home tells the user about. */
export type Announcement = {
  /** Stable for good: the seen list stores it. */
  id: string;
  title: string;
  /** Short lines, one per point. */
  points: readonly string[];
  /** Shown after a fresh install too; otherwise only to people who had the app before. */
  forNewUsers: boolean;
};

// ── components/help ───────────────────────────────────────────────────────────────────────

/** A screen that has help. */
export type HelpScreenId =
  | "home"
  | "expenses"
  | "insights"
  | "manage"
  | "settings"
  | "income"
  | "category"
  | "cycles"
  | "goals"
  | "goal"
  | "ledger"
  | "join"
  | "cycleSettings"
  | "incomeBudget"
  | "categories"
  | "backup"
  | "export"
  | "ledgers"
  | "ledger";

/** One thing to know or do on a screen. */
export type HelpTopic = { title: string; body: string };

export type HelpScreen = { title: string; topics: readonly HelpTopic[] };

// ── db/models/categories.models ───────────────────────────────────────────────────────────

export type Category = typeof categories.$inferSelect;

export type NewCategory = typeof categories.$inferInsert;

// ── db/models/cycles.models ───────────────────────────────────────────────────────────────

/** A cycle row as stored: an open-ended period (Cycles off) has no end date. */
export type CycleRow = typeof cycles.$inferSelect;

/** A cycle with an end date: every repeating cycle, and a period that has one. */
export type Cycle = CycleRow & CycleRange;

/** `endDate` is spelled out: null only for an open-ended period (Cycles off). */
export type NewCycle = typeof cycles.$inferInsert & {
  endDate: CalendarDate | null;
};

// ── db/models/expenses.models ─────────────────────────────────────────────────────────────

export type Expense = typeof expenses.$inferSelect;

export type NewExpense = typeof expenses.$inferInsert;

// ── db/models/goals.models ────────────────────────────────────────────────────────────────

export type Goal = typeof goals.$inferSelect;

export type NewGoal = typeof goals.$inferInsert;

export type GoalEntry = typeof goalEntries.$inferSelect;

export type NewGoalEntry = typeof goalEntries.$inferInsert;

// ── db/models/incomes.models ──────────────────────────────────────────────────────────────

export type Income = typeof incomes.$inferSelect;

export type NewIncome = typeof incomes.$inferInsert;

// ── db/models/ledgers.models ──────────────────────────────────────────────────────────────

export type Ledger = typeof ledgers.$inferSelect;

export type NewLedger = typeof ledgers.$inferInsert;

export type LedgerMember = typeof ledgerMembers.$inferSelect;

export type NewLedgerMember = typeof ledgerMembers.$inferInsert;

// ── db/models/settings.models ─────────────────────────────────────────────────────────────

export type SettingKey =
  (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS] | CycleCloseToldKey;

/** The last finished cycle told about in one ledger (`cycleCloseToldKey`). */
export type CycleCloseToldKey = `cycle_close_told:${string}`;

export type Setting = typeof settings.$inferSelect;

// ── db/models/sync.models ─────────────────────────────────────────────────────────────────

/** The tables of a shared ledger that sync. */
export type SyncedTable = (typeof SYNCED_TABLES)[number];

/** A changed row waiting to be pushed. */
export type OutboxItem = typeof syncOutbox.$inferSelect;

// ── db/wire ───────────────────────────────────────────────────────────────────────────────

/** Tables whose rows come from the server: the synced ones, and the members' names. */
export type WireTable = SyncedTable | "users";

/** A row as the server sends and takes it: its column names, times as ISO text. */
export type WireRow = Record<string, string | number | boolean | null>;

/** Any synced row as stored here. */
export type StoredRow = Record<string, unknown> & {
  updatedAt: Date;
  deletedAt: Date | null;
};

// ── db/models/users.models ────────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;

export type NewUser = typeof users.$inferInsert;

// ── db/mutations/categories.mutations ─────────────────────────────────────────────────────

export type CategoryRowChanges = Partial<
  Pick<NewCategory, "name" | "icon" | "color" | "sortOrder" | "isHidden">
>;

// ── db/mutations/cycles.mutations ─────────────────────────────────────────────────────────

export type CycleChanges = Partial<
  Pick<NewCycle, "startDate" | "endDate" | "budgetPaise">
>;

// ── db/mutations/expenses.mutations ───────────────────────────────────────────────────────

export type ExpenseChanges = Partial<
  Pick<
    NewExpense,
    | "ledgerId"
    | "amountPaise"
    | "date"
    | "categoryId"
    | "paymentMethod"
    | "note"
  >
>;

// ── db/mutations/goals.mutations ──────────────────────────────────────────────────────────

export type GoalChanges = Partial<
  Pick<
    NewGoal,
    | "name"
    | "icon"
    | "color"
    | "targetPaise"
    | "targetDate"
    | "startingPaise"
    | "countsFrom"
    | "achievedAt"
    | "targetReachedAt"
    | "sortOrder"
  >
>;

export type GoalEntryChanges = Partial<
  Pick<NewGoalEntry, "date" | "amountPaise" | "note">
>;

// ── db/mutations/incomes.mutations ────────────────────────────────────────────────────────

export type IncomeChanges = Partial<
  Pick<NewIncome, "ledgerId" | "amountPaise" | "date" | "note">
>;

// ── db/mutations/ledgers.mutations ────────────────────────────────────────────────────────

/** Everything an owner can change. Not `isPersonal`: it's set at seed and never changes. */
export type LedgerChanges = Partial<
  Pick<
    NewLedger,
    | "name"
    | "icon"
    | "color"
    | "usesCycles"
    | "tracksIncome"
    | "tracksBudget"
    | "goalPauses"
    | "cycleStartDay"
  >
>;

/** What a ledger tracks (Edit ledger → What it tracks). */
export type LedgerSwitches = Pick<
  Ledger,
  "usesCycles" | "tracksIncome" | "tracksBudget"
>;

/** A ledger's name, icon tile and colour (Edit ledger). */
export type LedgerLook = Pick<Ledger, "name" | "icon" | "color">;

// ── db/mutations/soft-delete ──────────────────────────────────────────────────────────────

/** Tables whose rows are soft-deleted (they have `id` and `deleted_at`). */
export type SoftDeletable =
  | typeof expenses
  | typeof incomes
  | typeof categories
  | typeof cycles
  | typeof goals
  | typeof goalEntries
  | typeof ledgers;

// ── db/queries/categories.queries ─────────────────────────────────────────────────────────

export type CategoryQuery = DeletedOption & {
  /** Hidden categories stay on past expenses but leave the add sheet. Default: included. */
  includeHidden?: boolean;
};

// ── db/queries/expenses.queries ───────────────────────────────────────────────────────────

export type ExpenseQuery = DateRange &
  DeletedOption & {
    /** Only this category's expenses (category drill-down). */
    categoryId?: string;
  };

export type ExpenseWithCategory = ReturnType<typeof listExpenses>[number];

// ── db/seed ───────────────────────────────────────────────────────────────────────────────

export type SeedResult = { userId: string; ledgerId: string; seeded: boolean };

// ── db/types ──────────────────────────────────────────────────────────────────────────────

/** The app's drizzle database (the expo-sqlite driver with the full schema). */
export type Db = ExpoSQLiteDatabase<typeof schema>;

/**
 * What queries and mutations run on: the database itself or a transaction. Drizzle's
 * transaction type differs from the database's, so this keeps only the builders they share.
 */
export type Executor = Pick<Db, "select" | "insert" | "update" | "delete">;

/** Runs raw SQL (backups read and write whole tables): the database or a transaction. */
export type RawExecutor = Pick<Db, "all" | "run">;

/** A date range, both ends inclusive (`YYYY-MM-DD`). Either end may be left open. */
export type DateRange = { from?: string; to?: string };

/** Soft-deleted rows are left out unless a query is asked for them. */
export type DeletedOption = { includeDeleted?: boolean };

// ── components/ledgers/member-avatar ──────────────────────────────────────────────────────

/** Someone as an avatar: `hue` is their place among the others, null for the user. */
export type AvatarPerson = { key: string; name: string; hue: number | null };

// ── data/backup ───────────────────────────────────────────────────────────────────────────

/** What the "Restore this backup?" check shows. */
export type BackupPreview = {
  /** When it was exported; null for a database file this app didn't export. */
  exportedAt: Date | null;
};

/** A backup database file restore has checked and migrated, ready to swap in. */
export type PreparedRestore = { uri: string; preview: BackupPreview };

// ── data/drive-backup ─────────────────────────────────────────────────────────────────────

/** The backup file in the Drive appDataFolder. */
export type DriveFile = {
  id: string;
  name: string;
  size: number;
  modifiedTime: Date;
};

/** The Google account connected for backups. */
export type GoogleAccount = {
  email: string;
  name: string | null;
  photo: string | null;
};

export type DriveBackupStatus = "idle" | "running" | "success" | "failed";

/** Where this phone's Drive backup stands (Settings → Backup & restore). */
export type DriveBackupState = {
  accountEmail: string | null;
  /** The Drive file this phone backs up to; null until it backs up, restores or skips. */
  fileId: string | null;
  lastBackupAt: Date | null;
  size: number | null;
  status: DriveBackupStatus;
  /** Why the latest backup failed, for the user. */
  error: string | null;
  autoBackup: boolean;
};

/** The Restore screen's params: the Drive file, as strings. */
export type RestoreParams = {
  fileId: string;
  name: string;
  size: string;
  modifiedTime: string;
  accountEmail: string;
  /** "1" right after connecting: restore or skip before leaving (back twice exits). */
  required?: string;
};

export type BackupRunResult = { ok: true } | { ok: false; message: string };

/**
 * Google Drive and the signed-in account, set by DatabaseGate (Google sign-in and Drive's
 * REST API) and by tests (in memory), so the data layer stays testable.
 */
export type BackupCloud = {
  /** Whether an account is connected (no network). */
  isSignedIn: () => boolean;
  /** The connected account, restoring the session silently; null if none. */
  getAccount: () => Promise<GoogleAccount | null>;
  /**
   * A fresh token proving to the server who is signed in to Google; null if this build has
   * no server sign-in set up. Throws if Google doesn't give one.
   */
  getIdToken: () => Promise<string | null>;
  /**
   * Google's account picker, asking for Drive access; null if the user backs out. Failures
   * the user can act on throw a BackupError.
   */
  signIn: () => Promise<GoogleAccount | null>;
  /** Revokes Drive access and signs out, so connecting again asks again. */
  signOut: () => Promise<void>;
  /** The newest backup file in appDataFolder, if any. */
  findBackup: () => Promise<DriveFile | null>;
  /** Creates an empty backup file in appDataFolder; returns its id. */
  createBackup: () => Promise<string>;
  /** Writes the local file at `uri` into the Drive file; null if that file is gone. */
  upload: (fileId: string, uri: string) => Promise<DriveFile | null>;
  /** Downloads the Drive file to a new local file; returns its uri. */
  download: (fileId: string) => Promise<string>;
  /** Deletes the Drive file (already gone counts as deleted). */
  deleteBackup: (fileId: string) => Promise<void>;
  /** Whether Google is reachable (to tell "you're offline" from other failures). */
  isOnline: () => Promise<boolean>;
};

/**
 * The user's account on the server (shared ledgers), set by DatabaseGate (Supabase) and by
 * tests. Every call throws if it fails.
 */
export type AccountServer = {
  /** Signs in with a Google ID token, creating the account the first time; its user id. */
  signIn: (idToken: string) => Promise<string>;
  /** Signs out this phone only. The session here is gone even if the server isn't told. */
  signOut: () => Promise<void>;
  /** Leaves every shared ledger, deletes the ones the user owns, then the account. */
  deleteAccount: () => Promise<void>;
};

/** System notifications for a backup in progress and its result (best effort). */
export type BackupNotifier = {
  /** Creates the channel and asks for permission (when an account is connected). */
  setup: () => Promise<void>;
  started: () => Promise<void>;
  succeeded: (at: Date) => Promise<void>;
  failed: () => Promise<void>;
};

// ── data/categories ───────────────────────────────────────────────────────────────────────

export type CategoryInput = {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
};

/** Reads a ledger other than the active one (an add sheet's target ledger). */
export type LedgerOption = { ledgerId?: string };

export type CategoryChanges = Partial<CategoryInput> & { isHidden?: boolean };

// ── data/category-detail ──────────────────────────────────────────────────────────────────

/** Everything the category drill-down shows for one category in one cycle. */
export type CategoryDetail = {
  category: Category;
  /** With Cycles off, the ledger's period (its end date can be null). */
  cycle: CycleRow;
  /** The cycle right before it, if any (what the delta compares with). */
  previous: Cycle | null;
  status: CycleStatus;
  /** Spent in the category this cycle. */
  amountPaise: Paise;
  /** Share of the cycle's spending; null when the cycle has no spending. */
  shareOfSpending: number | null;
  /** Share of the cycle's income; null when the cycle has no income. */
  shareOfIncome: number | null;
  /**
   * Change against the previous cycle (a running cycle on day N against the same N days of
   * the previous one); null when there's no previous cycle.
   */
  delta: MoneyDelta | null;
  /** Up to six cycles ending with this one, oldest first. */
  trend: CycleAmount<Cycle>[];
  /** This cycle's expenses in the category, newest first. */
  expenses: ExpenseWithCategory[];
};

// ── data/changes ──────────────────────────────────────────────────────────────────────────

/*
 * Change notifications for live hooks. Every write in the data layer reports the tables it
 * touched; hooks subscribe to the tables they read and re-run when one changes. This
 * replaces drizzle's `useLiveQuery`, which watches a single table (so it misses joins and
 * totals) and relies on expo-sqlite's native listener (absent under Jest). Sync (Phase 2)
 * will report the tables it writes the same way.
 */

export type DataTable =
  | "expenses"
  | "incomes"
  | "categories"
  | "cycles"
  | "ledgers"
  | "settings"
  | "goals"
  | "goal_entries";

// ── data/cycle-expenses ───────────────────────────────────────────────────────────────────

/** A cycle and its expenses (with their category), newest first. */
export type CycleExpenses = {
  /** With Cycles off, the ledger's period (its end date can be null). */
  cycle: CycleRow;
  expenses: ExpenseWithCategory[];
};

// ── data/cycle-incomes ────────────────────────────────────────────────────────────────────

/** A cycle, its incomes oldest first, and their total. */
export type CycleIncomes = {
  /** With Cycles off, the ledger's period (its end date can be null). */
  cycle: CycleRow;
  incomes: Income[];
  totalPaise: Paise;
};

// ── data/cycle-insights ───────────────────────────────────────────────────────────────────

/** Everything the Insights screen shows for one cycle. */
export type CycleInsights = {
  /** With Cycles off, the ledger's period (its end date can be null). */
  cycle: CycleRow;
  /** The cycle right before it, if any (what the deltas compare with). */
  previous: Cycle | null;
  summary: CycleSummary;
  /** Null for a period with no end date. */
  progress: CycleProgress | null;
  /** Spending per category, largest first. */
  categories: CategorySpending[];
  daily: DailySpending;
  /** Up to six cycles ending with this one, oldest first. Empty with Cycles off. */
  trend: CycleTrendPoint<Cycle>[];
  /** Spending per payment method, largest first. */
  payments: PaymentMethodShare[];
  /** The five largest expenses, largest first. */
  topExpenses: ExpenseWithCategory[];
  /** Number of expenses in the cycle. */
  expenseCount: number;
};

// ── data/cycle-report ─────────────────────────────────────────────────────────────────────

/** One cycle's PDF report data, with each category and entry filled in from the DB. */
export type CycleReportData = Omit<
  CycleReport<Cycle, ExpenseWithCategory, Income>,
  "categories"
> & {
  /** Spending per category, largest first. */
  categories: CategorySpending[];
};

// ── data/cycle-list ───────────────────────────────────────────────────────────────────────

/** One cycle with its totals (cycle picker, history). */
export type CycleListItem = {
  cycle: Cycle;
  status: CycleStatus;
  /** The cycle containing today. */
  isCurrent: boolean;
  incomePaise: Paise;
  spentPaise: Paise;
  /** Spent ÷ income; null with no income. */
  spentOfIncome: number | null;
};

/** The cycle history: every started cycle, newest first, and the savings across them. */
export type CycleHistory = {
  cycles: CycleListItem[];
  /** Over finished cycles with income only. */
  totals: HistoryTotals;
  /** Over every finished cycle. */
  spending: HistorySpending;
};

// ── data/cycle-overview ───────────────────────────────────────────────────────────────────

export type CategorySpending = CategoryShare & {
  category: ExpenseWithCategory["category"];
};

/** Everything Home shows for one cycle. */
export type CycleOverview = {
  /** With Cycles off, the ledger's period (its end date can be null). */
  cycle: CycleRow;
  summary: CycleSummary;
  /** Null for a period with no end date. */
  progress: CycleProgress | null;
  budget: BudgetStatus;
  /** Spending per category, largest first. */
  categories: CategorySpending[];
  /** The cycle's expenses, newest first. */
  expenses: ExpenseWithCategory[];
  /** The previous cycle's largest income, for the "Income received?" prompt. */
  suggestedIncomePaise: Paise | null;
};

// ── data/database ─────────────────────────────────────────────────────────────────────────

/** A database file opened on its own (a backup being made or checked). */
export type BackupDatabase = { db: Db; close: () => void };

/**
 * The file work behind backup and restore, set by DatabaseGate (expo-sqlite and
 * expo-file-system) and by tests (node:sqlite), so the data layer stays testable.
 * Uris are `file://` in the app and plain paths in tests.
 */
export type BackupFiles = {
  /** Writes a consistent copy of the live database to a new file named `fileName`. */
  snapshot: (fileName: string) => string;
  /** Moves a backup file (a downloaded copy in the cache) to where restore works on it. */
  stage: (uri: string) => string;
  open: (uri: string) => BackupDatabase;
  /** Deletes a staged file. */
  discard: (uri: string) => void;
  /**
   * Closes the live database and puts the staged file in its place (rolled back if it
   * fails). The app must restart afterwards either way.
   */
  replaceLive: (uri: string) => void;
};

// ── data/expenses ─────────────────────────────────────────────────────────────────────────

export type ExpenseInput = {
  /**
   * The ledger it goes to; the active one when left out. On an edit, moves the expense there
   * (with a category of that ledger).
   */
  ledgerId?: string;
  amountPaise: Paise;
  date: CalendarDate;
  categoryId: string;
  paymentMethod: PaymentMethod;
  note?: string | null;
};

// ── data/goals ────────────────────────────────────────────────────────────────────────────

/** What the add / edit goal sheet saves. */
export type GoalFields = {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
  targetPaise: Paise;
  /** Reach it by this date; null or left out for none. */
  targetDate?: CalendarDate | null;
  /** Already saved; 0 when left out. */
  startingPaise?: Paise;
  /** The first cycle that counts starts on or after this date. Default: today's cycle. */
  countsFrom?: CalendarDate;
};

/** A manual deposit (positive) or withdrawal (negative). */
export type GoalDepositInput = {
  amountPaise: Paise;
  date: CalendarDate;
  note?: string | null;
};

/** A cycle row with its totals, as the goal screens get it. */
export type GoalCycleRow = Cycle & { incomePaise: Paise; spentPaise: Paise };

/** A goal with everything its screens show. */
export type GoalView = {
  goal: Goal;
  /** The local day it was marked achieved; null while it's active. */
  achievedOn: CalendarDate | null;
  /** Pinned to Home. */
  isPinned: boolean;
  progress: GoalProgress<GoalCycleRow>;
  /** Manual deposits and withdrawals, oldest first. */
  deposits: GoalEntry[];
  /** Ledger-wide: the same for every goal. */
  pace: SavingsPace | null;
  /** Null without a target date. */
  plan: TargetPlan | null;
  /** Null only for a moment on a new day, before today's cycle exists. */
  finish: FinishProjection | null;
  /** Null without a target date (or with no cycle for today yet). */
  track: GoalTrack | null;
  /**
   * The running cycle while it will count toward the goal once it ends (active goals whose
   * `countsFrom` it has reached), with what it has saved so far. Null otherwise.
   */
  running: GoalRunningCycle | null;
};

/** The running cycle on a goal's history: "In progress · ₹5,712 so far". */
export type GoalRunningCycle = {
  cycle: GoalCycleRow;
  /** Income − spent so far, never below 0 (as a finished cycle counts). */
  savedSoFarPaise: Paise;
};

// ── data/cycle-close ──────────────────────────────────────────────────────────────────────

/** A goal as the "Cycle closed" notification sees it. */
export type ClosedCycleGoal = {
  id: string;
  name: string;
  countsFrom: CalendarDate;
  achievedOn: CalendarDate | null;
};

// ── data/incomes ──────────────────────────────────────────────────────────────────────────

export type IncomeQuery = DateRange & DeletedOption;

/** Income is a plain credit with no type; the note says what it was. */
export type IncomeInput = {
  /**
   * The ledger it goes to, which must track income; the active one when left out. On an edit,
   * moves the income there.
   */
  ledgerId?: string;
  amountPaise: Paise;
  date: CalendarDate;
  note?: string | null;
};

// ── data/ledger-list ──────────────────────────────────────────────────────────────────────

/** Someone in a ledger now, the user included. */
export type LedgerPerson = {
  userId: string;
  name: string;
  isYou: boolean;
  isOwner: boolean;
  joinedAt: Date;
};

/** A ledger with what its row and its edit screen say about it. */
export type LedgerOverview = {
  ledger: Ledger;
  /** The user owns it: they can change it and invite people. */
  isOwner: boolean;
  /** Who's in it: the owner, then the others as they joined. */
  members: LedgerPerson[];
  /** The tabs show this ledger. */
  isActive: boolean;
  /**
   * The cycle containing today, or with Cycles off the ledger's period. Undefined only for a
   * moment on a new day, before today's cycle exists.
   */
  period: CycleRow | undefined;
  /** Cycles off, and the period's end date has passed. */
  hasEnded: boolean;
  /** An entry dated today shows in it: it has started and hasn't ended. */
  takesEntries: boolean;
  /** The income in `period`, whether or not the ledger tracks income. */
  incomePaise: Paise;
};

// ── data/ledger-edits ─────────────────────────────────────────────────────────────────────

/**
 * A new ledger. With Cycles on the dates are its first cycle, which needs an end and must
 * contain today; with Cycles off they're its one period. The budget is that cycle's.
 */
export type LedgerInput = LedgerLook &
  LedgerSwitches &
  Period & { budgetPaise: Paise | null };

/** What Edit ledger can change. `period` applies only with Cycles off (after the change). */
export type LedgerEdits = Partial<LedgerLook & LedgerSwitches> & {
  period?: Pick<CycleRow, "endDate" | "budgetPaise">;
};

// ── data/sync ─────────────────────────────────────────────────────────────────────────────

/** One changed row on its way to the server. */
export type SyncChange = { table: SyncedTable; row: WireRow };

/** What the server did with a pushed row (see `push_changes` in supabase/migrations). */
export type SyncPushResult =
  /** Saved, or the server already has this version or a newer one. */
  | { status: "ok" }
  /** The owner's Plus has lapsed: it may be taken later. */
  | { status: "locked" }
  /** Not this user's to make; `row` is the server's version, if it has one. */
  | { status: "refused"; row: WireRow | null }
  /** A cycle for the same start date is already there: `row`. */
  | { status: "replaced"; row: WireRow }
  /** Breaks a rule of the table. */
  | { status: "invalid"; message: string };

/** One page of what changed in a ledger (see `pull_ledger` in supabase/migrations). */
export type SyncPage = {
  /** Null when the user isn't in it, or the server doesn't have it yet. */
  ledger: WireRow | null;
  /** Everyone who is or was in it, and their names. */
  members: WireRow[];
  users: WireRow[];
  /** All of them when any changed, else none. */
  cycles: WireRow[];
  categories: WireRow[];
  incomes: WireRow[];
  expenses: WireRow[];
  /** Where the next page starts, while there's `more`. */
  cursor: string | null;
  more: boolean;
  /** Where the next pull starts, taken from the first page. */
  checkpoint: string;
};

/** A ledger the server has the user in. */
export type SyncMembership = {
  ledgerId: string;
  /** False once they were removed or the ledger was deleted. */
  isOpen: boolean;
};

/** What to sync: everything, what this phone has to push, or one ledger. */
export type SyncScope = "all" | "outbox" | { ledgerId: string };

/**
 * The server side of shared ledgers, set by DatabaseGate (Supabase) and by tests. Calls throw
 * a `ServerUnreachableError` when offline or blocked, or another error if they fail.
 */
export type SyncServer = {
  /** The signed-in user's id, or null without a session. */
  getUserId: () => Promise<string | null>;
  listMemberships: () => Promise<SyncMembership[]>;
  /** What changed in a ledger after `since` (null = everything). */
  pull: (ledgerId: string, since: string | null) => Promise<SyncPage>;
  /** Sends changed rows, parents first; returns one result per row, in order. */
  push: (changes: SyncChange[]) => Promise<SyncPushResult[]>;
  /**
   * Calls `onChange` when something in the ledger changed, and whenever the connection is
   * (back) up, as changes made meanwhile aren't sent again. Returns the unsubscribe.
   */
  subscribe: (ledgerId: string, onChange: () => void) => () => void;
  /** A code for a ledger the user owns, which must be on the server already. */
  createInvite: (ledgerId: string) => Promise<InviteAnswer<Invite>>;
  /** What a code is for. Joins nothing. */
  previewInvite: (code: string) => Promise<InviteAnswer<InvitePreview>>;
  /** Joins the ledger the code is for. */
  acceptInvite: (code: string) => Promise<InviteAnswer<{ ledgerId: string }>>;
  /** Takes the user out of someone else's ledger. */
  leaveLedger: (ledgerId: string) => Promise<void>;
};

// ── data/invites ──────────────────────────────────────────────────────────────────────────

/** An invite to a shared ledger, for as many people as there's room for. */
export type Invite = {
  /** Six characters, as the server keeps it. */
  code: string;
  expiresAt: Date;
  /** How many more people fit in the ledger. */
  spotsLeft: number;
};

/** What someone sees of a ledger before joining it. */
export type InvitePreview = {
  ledgerId: string;
  name: string;
  icon: string;
  color: string;
  ownerName: string;
  /** Everyone in it, the owner first: names come only after joining. */
  initials: string[];
  /** Its current cycle, or its period with Cycles off; null when not known. */
  period: Period | null;
  /** The user is in it already. */
  joined: boolean;
};

/** Why the server turned an invite down (see `invites` in supabase/migrations). */
export type InviteRefusal =
  "invalid" | "expired" | "full" | "locked" | "too_many";

export type InviteProblem = InviteRefusal | "offline" | "signed_out" | "failed";

export type InviteAnswer<T> =
  { status: "ok"; value: T } | { status: InviteRefusal };

/** Someone joined a ledger the user owns. */
export type MemberJoined = { ledgerId: string; ledger: string; person: string };

/** A ledger whose owner removed the user, until they've been told. */
export type RemovedFromLedger = {
  ledgerId: string;
  ledger: string;
  owner: string;
};

// ── data/session ──────────────────────────────────────────────────────────────────────────

export type Session = { userId: string; ledgerId: string };

// ── data/settings ─────────────────────────────────────────────────────────────────────────

/** "system" follows the OS setting; "light" / "dark" override it for the app. */
export type ThemePreference = "system" | "light" | "dark";

// ── stores/delete-expense.store ───────────────────────────────────────────────────────────

/** What the confirmation shows about the expense, plus its id to delete. */
export type ExpenseToDelete = ListedExpense & { id: string };

// ── stores/delete-income.store ────────────────────────────────────────────────────────────

/** What the confirmation shows about the income, plus its id to delete. */
export type IncomeToDelete = Pick<
  Income,
  "id" | "amountPaise" | "date" | "note"
>;

// ── stores/entry-sheet.store ──────────────────────────────────────────────────────────────

/** Which add/edit entry sheet is up. */
export type EntrySheet = "expense" | "income";

/**
 * Values a sheet opens with: the amount Home's income prompt suggests, or the date the
 * Income list adds to when it shows a finished cycle.
 */
export type EntryPrefill = { amountPaise?: Paise; date?: CalendarDate };

// ── stores/expense-filters.store ──────────────────────────────────────────────────────────

/** The Expenses filter chips, each with its own sheet. */
export type ExpenseFilterSheet = "category" | "payment" | "amount";

// ── stores/expense-selection.store ────────────────────────────────────────────────────────

/** What select mode keeps about an expense: its id and amount, for the bar's total. */
export type SelectableExpense = { id: string; amountPaise: Paise };

// ── stores/snackbar.store ─────────────────────────────────────────────────────────────────

/**
 * What the snackbar reports: "success" (saved, added), "error" (couldn't …) or "info"
 * (everything else, e.g. "… deleted" with Undo). Sets the badge colour and default icon.
 */
export type SnackbarTone = "success" | "error" | "info";

export type SnackbarOptions = {
  message: string;
  /** Defaults to "info". */
  tone?: SnackbarTone;
  /** Overrides the tone's icon, e.g. "delete" for "… deleted". */
  icon?: AppIcon;
  /** e.g. "Undo". Shown only with `onAction`. */
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
};

export type Snackbar = SnackbarOptions & { id: number };

// ── theme/categories ──────────────────────────────────────────────────────────────────────

export type CategoryColor = keyof typeof CATEGORY_COLORS;

/** A category hue: solid tile/chart tone, the glyph on it, and the light-mode chip tint. */
export type CategoryTone = { solid: string; glyph: string; pastel: string };

// ── theme/hard-shadow ─────────────────────────────────────────────────────────────────────

/**
 * Surface levels with a hard offset shadow: `bold` (2 px outline, 3 px shadow), `accent`
 * (yellow, 2.5 px ink outline, 4 px), `hero` (2.5 px, 5 px), `dialog` (2.5 px, 5 px).
 */
export type HardShadowLevel = "subtle" | "bold" | "accent" | "hero" | "dialog";

// ── theme/colors ──────────────────────────────────────────────────────────────────────────

export type ColorScheme = keyof typeof COLORS;

export type ColorToken = keyof (typeof COLORS)["light"];

export type ThemeColors = Record<ColorToken, string>;

// ── theme/icons ───────────────────────────────────────────────────────────────────────────

export type AppIcon = keyof typeof ICONS;

// ── theme/typography ──────────────────────────────────────────────────────────────────────

export type TypeScaleVariant = keyof typeof TYPE_SCALE;

// ── lib/sortable ──────────────────────────────────────────────────────────────────────────

/** A drag-to-reorder list's rows: id → slot, 0 at the top. */
export type SortSlots = Record<string, number>;

// ── lib/confetti ──────────────────────────────────────────────────────────────────────────

/** One confetti piece: where it starts, how it moves and when (px, degrees, ms). */
export type ConfettiPiece = {
  key: number;
  color: string;
  round: boolean;
  width: number;
  height: number;
  x: number;
  drift: number;
  sway: number;
  spin: number;
  delayMs: number;
  fallMs: number;
};

// ── lib/haptics ───────────────────────────────────────────────────────────────────────────

export type HapticFeedback =
  "light" | "medium" | "heavy" | "selection" | "error" | "success";

// ── lib/shake ─────────────────────────────────────────────────────────────────────────────

/** One accelerometer reading: each axis in g (gravity included), `timeMs` in milliseconds. */
export type MotionSample = { x: number; y: number; z: number; timeMs: number };

export type ShakeOptions = {
  /** How much (in g) a reading must differ from the one before to be a swing. */
  swingForce: number;
  /** The fewest swings that make a shake. */
  minSwings: number;
  /** The swings of a shake must cover at least this long, first to last. */
  minSpanMs: number;
  /** A gap longer than this between swings (or readings) starts the run again. */
  maxPauseMs: number;
  /** Readings closer than this to the last one used are skipped. */
  minStepMs: number;
};

// ── components/budget/budget-sheet ────────────────────────────────────────────────────────

/** Whose budget the sheet sets: one cycle's (Home, Manage › Income & budget) or the default. */
export type BudgetTarget =
  { kind: "cycle"; overview: CycleOverview } | { kind: "default" };

// ── components/category/category-sheet ────────────────────────────────────────────────────

/** Which category the sheet edits, or a new one. */
export type CategorySheetTarget =
  { kind: "new" } | { kind: "edit"; category: Category };

// ── components/dynamic-icon ───────────────────────────────────────────────────────────────

export type IconFamilies = typeof ICON_FAMILIES;

export type IconFamily = keyof IconFamilies;

/** `name` is checked against the glyphs of the chosen `family`. */
export type DynamicIconProps = {
  [F in IconFamily]: {
    family: F;
    name: ComponentProps<IconFamilies[F]>["name"];
    /** Defaults to 24. A `size-*` class also works. */
    size?: number;
    /** Defaults to the theme's foreground. A `text-*` class also works. */
    color?: ColorValue;
    /** `text-*` sets the colour and `size-*` the size. Explicit props win. */
    className?: string;
  };
}[IconFamily];

// ── components/expenses/filter-sheets ─────────────────────────────────────────────────────

/** A category the Category filter offers. */
export type FilterCategory = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

// ── components/expenses/labels ────────────────────────────────────────────────────────────

/** The steps of the expense sheet: an expense's details, and the Add / Edit form. */
export type ExpenseSheetPane =
  | "detail"
  | "entry"
  | "categories"
  | "newCategory"
  | "date"
  | "move"
  | "ledger";

// ── components/goals/labels ───────────────────────────────────────────────────────────────

/** The Goals screen's tabs: Active, then Achieved. */
export type GoalTab = "active" | "achieved";

// ── components/goals/use-reached-celebration ──────────────────────────────────────────────

/**
 * The goal-reached celebration on the detail screen: `waiting` while a sheet still covers
 * the card (the bar stays at `heldRatio`, the reached block stays hidden), then `playing`.
 */
export type GoalCelebration = {
  phase: "idle" | "waiting" | "playing";
  heldRatio: number;
};

// ── components/goals/goal-sheet ───────────────────────────────────────────────────────────

/** What the goal sheet opens for: a new goal, or one to edit. */
export type GoalSheetTarget = { kind: "new" } | { kind: "edit"; goal: Goal };

// ── components/goals/detail-labels ────────────────────────────────────────────────────────

/** How a History amount is coloured: muted for a cycle that added ₹0, red below 0. */
export type GoalAmountTone = "default" | "muted" | "negative";

type GoalHistoryBase = {
  key: string;
  title: string;
  meta: string;
  amount: string;
  tone: GoalAmountTone;
};

/** One row of a goal's History (canvas Goal detail), newest first. */
export type GoalHistoryRow =
  /** The running cycle: "In progress", what it saved so far; not editable. */
  | (GoalHistoryBase & { kind: "running" })
  /** A counted finished cycle; tap to change its amount for this goal. */
  | (GoalHistoryBase & {
      kind: "cycle";
      cycle: GoalCycleRow;
      livePaise: Paise;
      amountPaise: Paise;
      edited: boolean;
    })
  /** Money added or taken out by hand; tap to edit or delete it. */
  | (GoalHistoryBase & { kind: "deposit"; entry: GoalEntry })
  /** Already saved when the goal was set up; edited in the goal sheet. */
  | (GoalHistoryBase & { kind: "starting" });

/** The amount line on the goal detail card: "₹57,938 to go", "₹3,400 over target". */
export type GoalLeftLabel = { label: string; reached: boolean };

/**
 * The lines under the status on the goal detail card: what to save per cycle to reach the
 * target date (dated goals only), and the average savings the projections use.
 */
export type GoalPlanLines = { plan: string | null; pace: string | null };

/** The money sheet's two kinds: a deposit or a withdrawal. */
export type GoalMoneyKind = "add" | "take";

// ── components/goals/labels ───────────────────────────────────────────────────────────────

/** The status under an active goal's bar: "On track", "~6 cycles · Apr 2027". */
export type GoalStatus = { label: string; tone: BadgeTone };

/** A goals notification (goal reached, cycle closed): its text, and the route a tap opens. */
export type GoalNotice = { title: string; body: string; url: string };

// ── components/home/labels ────────────────────────────────────────────────────────────────

export type BadgeTone =
  "success" | "warning" | "destructive" | "brand" | "neutral";

// ── components/income/labels ──────────────────────────────────────────────────────────────

/** What the income copy needs from an income. */
export type ListedIncome = {
  amountPaise: Paise;
  date: CalendarDate;
  note: string | null;
};

/** The steps of the Add / Edit income sheet (iOS picks the date inline, as a step). */
export type IncomeSheetPane = "entry" | "date" | "ledger";

// ── components/insights/chart-math ────────────────────────────────────────────────────────

export type DonutSegment = {
  /** Visible arc length (the gap between segments already taken off). */
  length: number;
  /** Where the arc starts along the circle, from 12 o'clock clockwise. */
  start: number;
};

export type AxisLabel = {
  /** 0-based day of the cycle the label sits under. */
  index: number;
  label: string;
  align: "start" | "center" | "end";
};

export type Point = readonly [x: number, y: number];

// ── components/insights/labels ────────────────────────────────────────────────────────────

/** Colour role of a figure or delta: good, a warning, overspent, plain or secondary. */
export type Tone =
  | "default"
  | "success"
  | "warning"
  | "destructive"
  /** A change for the worse (Insights summary deltas): red in light, amber in dark. */
  | "bad"
  | "muted";

export type SummaryItem = {
  label: string;
  value: string;
  tone: Tone;
  /** The line under the value ("▲ 6% vs last"); null when there's nothing to compare. */
  delta: { text: string; tone: Tone } | null;
};

// ── components/ui/bottom-sheet ────────────────────────────────────────────────────────────

export type SheetRef = BottomSheetModal;

// ── components/ui/button ──────────────────────────────────────────────────────────────────

export type ButtonProps = Omit<
  ComponentProps<typeof StyledPressableScale>,
  "children"
> &
  VariantProps<typeof buttonVariants> & {
    className?: string;
    labelClassName?: string;
    /**
     * Haptic fired on press, not press-in, so a touch that turns into a scroll stays silent.
     * Defaults to "light"; `false` turns it off.
     */
    haptic?: HapticFeedback | false;
    /** A string is rendered as the button label; anything else is rendered as-is. */
    children?: ReactNode;
  };

// ── components/ui/icon-tile ───────────────────────────────────────────────────────────────

export type IconTileSize = keyof typeof SIZES;

// ── components/ui/segmented-control ───────────────────────────────────────────────────────

export type SegmentOption<T extends string> = { value: T; label: string };

// ── components/ui/sheet-state ─────────────────────────────────────────────────────────────

/** Where the `Sheet` around a component is in its life. */
export type SheetState = {
  /** The sheet has started sliding up (its content is laid out and on screen). */
  opening: boolean;
  /** The sheet has come to rest open. */
  open: boolean;
  /** The sheet is closing; its content stays mounted while it slides away. */
  closing: boolean;
  /**
   * Counts the times the sheet has been brought up. Opening it again while it's still
   * closing turns it back up with the same content mounted, so mount-time work (autofocus)
   * keys on this instead.
   */
  presentation: number;
};

// ── components/ui/text-input ──────────────────────────────────────────────────────────────

export type TextInputRef = ComponentRef<typeof RNTextInput>;

export type TextInputProps = Omit<ComponentProps<typeof RNTextInput>, "ref"> & {
  className?: string;
  ref?: Ref<TextInputRef>;
  /**
   * Reformats what was typed (e.g. Indian grouping). The field shows the result straight
   * away, and `onChangeText` gets it instead of the raw text.
   */
  format?: (raw: string) => string;
  /**
   * Called with the text the field shows each time it changes: every keystroke (after
   * `format`) and every write of a `value` set from outside. Unlike `onChangeText` it runs
   * straight away, not as a transition, so a parent can keep something in step with the field
   * (the amount field sizes itself from a copy of its text).
   */
  onShownText?: (text: string) => void;
};
