/*
 * Which ledger an add / edit sheet writes to, as pure functions of the user's ledgers.
 */
import type { LedgerOverview } from "@/types";

/**
 * The ledger an add sheet opens on: the active one, or, when it can't take an entry today (it
 * ended or hasn't started), the first that can. With none, it stays on the active one.
 */
export function defaultTarget(
  ledgers: readonly LedgerOverview[],
  activeId: string,
): string {
  const open = ledgers.filter((l) => l.takesEntries);
  if (open.some((l) => l.ledger.id === activeId)) return activeId;
  return open[0]?.ledger.id ?? activeId;
}

/**
 * The ledgers "Add to" lists: those that take entries today, plus any in `keep` (the picked
 * one, and the one an edited entry is in).
 */
export function targetChoices(
  ledgers: readonly LedgerOverview[],
  keep: readonly (string | undefined)[],
): LedgerOverview[] {
  return ledgers.filter((l) => l.takesEntries || keep.includes(l.ledger.id));
}
