import { act, renderHook } from "@testing-library/react-native";

import type { GoalView } from "@/types";

import { addGoal, addGoalEntry, getGoal } from "./goals";
import { useGoalReachedKeeper } from "./goal-reached-keeper";
import { addIncome } from "./incomes";
import { coverCycles, setupData } from "./test-utils";

const TODAY = "2026-11-16";

jest.mock("./today", () => ({ useToday: () => "2026-11-16" }));

const goal = (name: string, targetPaise: number) =>
  addGoal({ name, icon: "plane", color: "teal", targetPaise }, TODAY);

describe("useGoalReachedKeeper", () => {
  it("tells once about goals that reach their target, marking them", async () => {
    await setupData();
    coverCycles(TODAY);
    addIncome({ amountPaise: 10_000_00, date: TODAY });
    const phone = goal("Phone", 10_000_00);
    const bike = goal("Bike", 10_000_00);
    const car = goal("Car", 1_00_000_00);
    const told: string[][] = [];
    const onReached = (views: GoalView[]) =>
      told.push(views.map((view) => view.goal.name));

    await renderHook(() => useGoalReachedKeeper(onReached));
    expect(told).toEqual([]);

    await act(async () => {
      addGoalEntry(phone, { amountPaise: 10_000_00, date: TODAY });
      addGoalEntry(bike, { amountPaise: 12_000_00, date: TODAY });
    });
    expect(told).toEqual([["Phone", "Bike"]]);
    expect(getGoal(phone, TODAY)?.goal.targetReachedAt).toBeInstanceOf(Date);
    expect(getGoal(car, TODAY)?.goal.targetReachedAt).toBeNull();

    // More money in a goal already told about changes nothing.
    await act(async () => {
      addGoalEntry(phone, { amountPaise: 1_000_00, date: TODAY });
    });
    expect(told).toHaveLength(1);
  });
});
