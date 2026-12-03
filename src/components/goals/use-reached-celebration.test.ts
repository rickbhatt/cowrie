import type { GoalView } from "@/types";

import { justReached } from "./use-reached-celebration";

function view(
  overrides: {
    id?: string;
    reached?: boolean;
    targetReachedAt?: Date | null;
    achievedOn?: string | null;
  } = {},
): GoalView {
  return {
    goal: {
      id: overrides.id ?? "g",
      targetReachedAt: overrides.targetReachedAt ?? null,
    },
    progress: { reached: overrides.reached ?? false },
    achievedOn: overrides.achievedOn ?? null,
  } as GoalView;
}

describe("justReached", () => {
  it("is true when an active goal first reaches its target", () => {
    expect(justReached(view(), view({ reached: true }))).toBe(true);
  });

  it("is false without a change to reached, or on another goal", () => {
    expect(justReached(undefined, view({ reached: true }))).toBe(false);
    expect(justReached(view({ reached: true }), view({ reached: true }))).toBe(
      false,
    );
    expect(justReached(view(), view())).toBe(false);
    expect(
      justReached(view({ id: "a" }), view({ id: "b", reached: true })),
    ).toBe(false);
    expect(justReached(view(), undefined)).toBe(false);
  });

  it("is false once it was told before, or for an achieved goal", () => {
    expect(
      justReached(
        view({ targetReachedAt: new Date() }),
        view({ reached: true, targetReachedAt: new Date() }),
      ),
    ).toBe(false);
    expect(
      justReached(view(), view({ reached: true, achievedOn: "2026-11-01" })),
    ).toBe(false);
  });
});
