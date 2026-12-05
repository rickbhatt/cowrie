import type { Announcement } from "@/types";

import { ANNOUNCEMENTS } from "./content";
import { dueAnnouncements, idsSeenOnInstall } from "./due";

const announcement = (id: string, forNewUsers: boolean): Announcement => ({
  id,
  title: id,
  points: [`About ${id}`],
  forNewUsers,
});

const LIST = [
  announcement("budgets", false),
  announcement("help-and-tips", true),
  announcement("goals", false),
];

const ids = (list: readonly Announcement[]) => list.map((a) => a.id);

describe("dueAnnouncements", () => {
  it("after a fresh install, shows only the ones for new users", () => {
    expect(ids(dueAnnouncements(LIST, idsSeenOnInstall(LIST)))).toEqual([
      "help-and-tips",
    ]);
  });

  it("after an update, shows every one not seen, in order", () => {
    expect(ids(dueAnnouncements(LIST, []))).toEqual([
      "budgets",
      "help-and-tips",
      "goals",
    ]);
    expect(ids(dueAnnouncements(LIST, ["help-and-tips"]))).toEqual([
      "budgets",
      "goals",
    ]);
  });

  it("shows nothing once all are seen, and ignores unknown ids", () => {
    expect(
      dueAnnouncements(LIST, ["goals", "budgets", "help-and-tips", "gone"]),
    ).toEqual([]);
  });

  it("shows one added later to someone who installed before it", () => {
    const seenOnInstall = idsSeenOnInstall(LIST);
    const later = [announcement("insights", false), ...LIST];
    expect(ids(dueAnnouncements(later, [...seenOnInstall, "help-and-tips"])))
      .toEqual(["insights"]);
  });
});

describe("ANNOUNCEMENTS", () => {
  it("have unique ids and at least one point each", () => {
    expect(new Set(ids(ANNOUNCEMENTS)).size).toBe(ANNOUNCEMENTS.length);
    for (const a of ANNOUNCEMENTS) expect(a.points.length).toBeGreaterThan(0);
  });

  it("introduce Help & tips to everyone, new users included", () => {
    expect(
      ANNOUNCEMENTS.find((a) => a.id === "help-and-tips")?.forNewUsers,
    ).toBe(true);
  });
});
