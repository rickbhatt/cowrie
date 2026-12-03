import { useRouter } from "expo-router";
import { useState } from "react";

import {
  AchievedGoals,
  GoalsEmpty,
  GoalTabEmpty,
  SortableGoalCards,
} from "@/components/goals/goal-list";
import { GoalSheet } from "@/components/goals/goal-sheet";
import {
  GoalsInfoButton,
  GoalsInfoDialog,
} from "@/components/goals/goals-info";
import { goalTabOptions } from "@/components/goals/labels";
import {
  HeaderActionButton,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  getGoalsInfoSeen,
  markGoalsInfoSeen,
  reorderGoals,
  useGoals,
  useToday,
} from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";
import type { GoalTab, GoalView } from "@/types";

/**
 * Goals (canvas Goals, Goals · Achieved, Goals · Empty), opened from Settings. Active | Achieved
 * tabs (the segmented control Insights' By category uses): the active goals as cards with
 * their progress, in the user's order (long-press to drag), or the achieved ones. + in the
 * header adds a goal; a tap on a goal opens it (`goals/[id]`), where it's edited. "How goals
 * work" opens by itself on the first visit (remembered in `settings`) and from the (i).
 */
export default function GoalsScreen() {
  const router = useRouter();
  const today = useToday();
  const goals = useGoals(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<GoalTab>("active");
  const [infoOpen, setInfoOpen] = useState(() => !getGoalsInfoSeen());

  const active = goals.filter((view) => !view.achievedOn);
  const achieved = goals.filter((view) => view.achievedOn);

  const addGoal = () => setSheetOpen(true);
  const open = (view: GoalView) =>
    router.push({ pathname: "/goals/[id]", params: { id: view.goal.id } });

  const closeInfo = () => {
    setInfoOpen(false);
    try {
      markGoalsInfoSeen();
    } catch {
      // Not saved: it shows again next visit, which is harmless.
    }
  };

  const reorder = (ids: string[]) => {
    try {
      // Achieved goals keep their places after the active ones.
      reorderGoals([...ids, ...achieved.map((view) => view.goal.id)]);
    } catch {
      showSnackbar({ message: "Couldn't save the new order", tone: "error" });
    }
  };

  return (
    <SettingsPage
      title="Goals"
      className="gap-3.5"
      scrollEnabled={!dragging}
      titleAccessory={<GoalsInfoButton onPress={() => setInfoOpen(true)} />}
      action={
        <HeaderActionButton
          icon="add"
          accessibilityLabel="Add goal"
          onPress={addGoal}
        />
      }
    >
      {goals.length === 0 ? (
        <GoalsEmpty onAdd={addGoal} />
      ) : (
        <>
          <SegmentedControl
            options={goalTabOptions(active.length, achieved.length)}
            value={tab}
            onChange={setTab}
            accessibilityLabel="Goals shown"
          />
          {tab === "active" ? (
            active.length > 0 ? (
              <SortableGoalCards
                goals={active}
                onPress={open}
                onReorder={reorder}
                onDragChange={setDragging}
              />
            ) : (
              <GoalTabEmpty tab="active" />
            )
          ) : achieved.length > 0 ? (
            <AchievedGoals goals={achieved} onPress={open} />
          ) : (
            <GoalTabEmpty tab="achieved" />
          )}
        </>
      )}

      <GoalSheet
        open={sheetOpen}
        target={{ kind: "new" }}
        onClose={() => setSheetOpen(false)}
      />
      <GoalsInfoDialog open={infoOpen} onClose={closeInfo} />
    </SettingsPage>
  );
}
