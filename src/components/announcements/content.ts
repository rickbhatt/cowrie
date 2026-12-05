/*
 * What the "Got it" sheet on Home tells the user about. Plain data: to announce a feature,
 * add an entry at the top. Never change or reuse an id; the seen list stores them.
 */
import type { Announcement } from "@/types";

/** Every announcement, newest first (the order the sheet shows them in). */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: "help-and-tips",
    title: "Help is a shake away",
    points: [
      "Shake your phone to see tips for the screen you're on.",
      "All the tips are in Settings → Help & tips.",
      "Rather not shake? Turn off Shake for help in Settings.",
    ],
    forNewUsers: true,
  },
];
