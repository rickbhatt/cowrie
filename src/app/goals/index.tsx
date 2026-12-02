import { useState } from "react";

import {
  AchievedGoals,
  GoalsEmpty,
  SortableGoalCards,
} from "@/components/goals/goal-list";
import { GoalSheet } from "@/components/goals/goal-sheet";
import { goalSectionLabel } from "@/components/goals/labels";
import {
  HeaderActionButton,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { ListSectionLabel } from "@/components/ui/list-row";
import { reorderGoals, useGoals, useToday } from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";
import type { GoalSheetTarget, GoalView } from "@/types";

/**
 * Goals (canvas Goals, Goals · Empty), opened from Settings: the active goals as cards with
 * their progress, in the user's order (long-press to drag), then the achieved ones. + in the
 * header adds a goal; a tap on a goal edits it.
 */
export default function GoalsScreen() {
  const today = useToday();
  const goals = useGoals(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [target, setTarget] = useState<GoalSheetTarget>({ kind: "new" });
  const [dragging, setDragging] = useState(false);

  const active = goals.filter((view) => !view.achievedOn);
  const achieved = goals.filter((view) => view.achievedOn);

  const openSheet = (next: GoalSheetTarget) => {
    setTarget(next);
    setSheetOpen(true);
  };
  const edit = (view: GoalView) => openSheet({ kind: "edit", goal: view.goal });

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
      action={
        <HeaderActionButton
          icon="add"
          accessibilityLabel="Add goal"
          onPress={() => openSheet({ kind: "new" })}
        />
      }
    >
      {goals.length === 0 ? (
        <GoalsEmpty onAdd={() => openSheet({ kind: "new" })} />
      ) : null}

      {active.length > 0 ? (
        <>
          <ListSectionLabel>{goalSectionLabel("Active", active.length)}</ListSectionLabel>
          <SortableGoalCards
            goals={active}
            onPress={edit}
            onReorder={reorder}
            onDragChange={setDragging}
          />
        </>
      ) : null}

      {achieved.length > 0 ? (
        <>
          <ListSectionLabel className="pt-1.5">
            Achieved
          </ListSectionLabel>
          <AchievedGoals goals={achieved} onPress={edit} />
        </>
      ) : null}

      <GoalSheet
        open={sheetOpen}
        target={target}
        onClose={() => setSheetOpen(false)}
      />
    </SettingsPage>
  );
}
