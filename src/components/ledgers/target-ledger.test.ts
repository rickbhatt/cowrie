import type { LedgerOverview } from "@/types";

import { defaultTarget, targetChoices } from "./target-ledger";

const make = (id: string, takesEntries = true) =>
  ({ ledger: { id }, takesEntries }) as LedgerOverview;
const ids = (list: LedgerOverview[]) => list.map((l) => l.ledger.id);

describe("defaultTarget", () => {
  it("is the active ledger while it takes entries", () => {
    expect(defaultTarget([make("personal"), make("flat")], "flat")).toBe(
      "flat",
    );
  });

  it("is the first open ledger when the active one has ended", () => {
    const ledgers = [make("old", false), make("personal"), make("trip", false)];
    expect(defaultTarget(ledgers, "trip")).toBe("personal");
  });

  it("stays on the active ledger when none takes entries", () => {
    expect(defaultTarget([make("trip", false)], "trip")).toBe("trip");
    expect(defaultTarget([], "trip")).toBe("trip");
  });
});

describe("targetChoices", () => {
  const ledgers = [make("personal"), make("trip", false), make("old", false)];

  it("leaves out ledgers that take no entries today", () => {
    expect(ids(targetChoices(ledgers, []))).toEqual(["personal"]);
  });

  it("keeps the ledger an entry is already in", () => {
    expect(ids(targetChoices(ledgers, ["trip", undefined]))).toEqual([
      "personal",
      "trip",
    ]);
  });
});
