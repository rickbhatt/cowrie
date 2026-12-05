import type { Announcement } from "@/types";

/** The announcements not seen yet, in the order given. */
export function dueAnnouncements(
  announcements: readonly Announcement[],
  seen: readonly string[],
): Announcement[] {
  const seenIds = new Set(seen);
  return announcements.filter((announcement) => !seenIds.has(announcement.id));
}

/**
 * The ids a fresh install counts as already seen: everything that isn't for new users, so a
 * new user only hears about what helps them start, not about what changed for others.
 */
export function idsSeenOnInstall(
  announcements: readonly Announcement[],
): string[] {
  return announcements
    .filter((announcement) => !announcement.forNewUsers)
    .map((announcement) => announcement.id);
}
