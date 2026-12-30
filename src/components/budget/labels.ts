/*
 * Copy for the Set budget sheet, as pure functions so every state is unit-tested.
 */
import { budgetBadge, money } from "@/components/home/labels";
import type { BadgeTone, BudgetStatus, Paise } from "@/types";

/**
 * The pill under the amount: what's spent and where it stands against the typed budget,
 * "₹18,400 spent · on track for ₹27,800". Without an amount, just "₹18,400 spent".
 */
export function budgetSheetBadge(
  status: BudgetStatus,
  spentPaise: Paise,
): { label: string; tone: BadgeTone } {
  const spent = `${money(spentPaise)} spent`;
  if (status.kind === "none") return { label: spent, tone: "neutral" };
  const badge = budgetBadge(status);
  const detail = badge.label.charAt(0).toLowerCase() + badge.label.slice(1);
  return { label: `${spent} · ${detail}`, tone: badge.tone };
}

/**
 * The sheet's action: "Save budget", or "Remove budget" once the amount is cleared from a
 * budget that's set. `null` disables it (nothing typed and nothing to remove).
 */
export function budgetSaveLabel(
  amountPaise: Paise | null,
  savedPaise: Paise | null,
): string | null {
  if (amountPaise !== null) return "Save budget";
  return savedPaise === null ? null : "Remove budget";
}

/** The snackbar after a save: "Budget saved", "Budget removed". */
export function budgetSavedMessage(amountPaise: Paise | null): string {
  return amountPaise === null ? "Budget removed" : "Budget saved";
}

/** The note under the sheet. Insights measure against income only when the ledger tracks it. */
export function budgetHelper(tracksIncome: boolean): string {
  return tracksIncome
    ? "A budget is a soft ceiling. It only warns you as you get close; Insights always measure spending against income."
    : "A budget is a soft ceiling. It only warns you as you get close.";
}
