/*
 * Copy for the onboarding screens (welcome carousel, first cycle), as pure functions so every state is unit-tested.
 */
import { cycleRepeatLabel } from "@/components/cycles/labels";
import { formatDateRange } from "@/domain/dates";
import type { FirstCycle } from "@/types";

/** The preview card: "14 Nov – 13 Dec" and "Repeats monthly" / "Repeats every 45 days". */
export function firstCyclePreview(first: FirstCycle): {
  range: string;
  repeat: string;
} {
  return {
    range: formatDateRange(first.cycle.startDate, first.cycle.endDate),
    repeat: cycleRepeatLabel(first.repeat),
  };
}

/*
 * Copy for the welcome carousel (canvas: brutal/Welcome, slides 1–5).
 */

/** Each slide's title and body, in order. */
export const WELCOME_SLIDES = [
  {
    title: "Every rupee, in one tap",
    body: "Tap + from any screen to log an expense. Amount, category, done.",
  },
  {
    title: "Cycles that follow your income",
    body: "Track money over the dates your income covers, not just calendar months. Each cycle repeats on its own.",
  },
  {
    title: "See where it goes",
    body: "Spending by category, day by day, and a projection of where the cycle will land. A budget warns you; it never blocks you.",
  },
  {
    title: "Savings that count toward your goals",
    body: "Whatever’s left at the end of a cycle moves your goals forward.",
  },
  {
    title: "Works offline. Backed up to your Drive.",
    body: "Everything stays on your phone and works without internet. No account needed. Connect Google Drive when you like, and Cowrie backs up every day on its own.",
  },
] as const;

/** Whether `index` (0-based) is the last of `count` slides. */
export function isLastWelcomeSlide(index: number, count: number): boolean {
  return index >= count - 1;
}

/** The main button: "Next" on every slide but the last, which says "Get started". */
export function welcomeNextLabel(index: number, count: number): string {
  return isLastWelcomeSlide(index, count) ? "Get started" : "Next";
}

/** The dots, read aloud: "Page 1 of 5". */
export function welcomeDotsLabel(index: number, count: number): string {
  return `Page ${index + 1} of ${count}`;
}

/** The slide a horizontal pager shows at `offset` (the nearer one mid-swipe), kept in range. */
export function welcomeSlideAt(
  offset: number,
  pageWidth: number,
  count: number,
): number {
  if (pageWidth <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / pageWidth)));
}
