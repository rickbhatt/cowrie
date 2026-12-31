import { isCalendarDate } from "@/domain/dates";
import type { InviteProblem, Paise } from "@/types";

/** Thrown when a write names a row that doesn't exist (or is deleted, where that matters). */
export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} ${id} not found`);
    this.name = "NotFoundError";
  }
}

/**
 * A backup file that can't be restored. The message is written for the user (it's shown as
 * is); the database is left as it was.
 */
export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackupError";
  }
}

/** The server can't be reached (offline, blocked, down). Not a fault: sync tries again later. */
export class ServerUnreachableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerUnreachableError";
  }
}

/** Inviting, joining or leaving didn't work; the message is written for the user. */
export class InviteError extends Error {
  constructor(
    readonly problem: InviteProblem,
    message: string,
  ) {
    super(message);
    this.name = "InviteError";
  }
}

/** Amounts are positive whole paise. */
export function assertAmount(amountPaise: Paise): void {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new RangeError(
      `Amount must be a positive whole number of paise, got ${amountPaise}`,
    );
  }
}

/** A budget is positive whole paise, or null for none. */
export function assertBudget(budgetPaise: Paise | null): void {
  if (budgetPaise !== null) assertAmount(budgetPaise);
}

export function assertDate(date: string): void {
  if (!isCalendarDate(date)) {
    throw new RangeError(`Expected a YYYY-MM-DD date, got ${date}`);
  }
}

/** Trims a note; a blank one is stored as null. */
export function cleanNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim();
  return trimmed ? trimmed : null;
}
