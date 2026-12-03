import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
import { selectedCountLabel } from "@/components/expenses/labels";
import {
  CYCLE_CLOSE_NOTICE_SUBTITLE,
  CYCLE_CLOSE_NOTICE_TITLE,
  deleteGoalsDescription,
  deleteGoalsTitle,
  goalsDeletedMessage,
  goalTabOptions,
} from "@/components/goals/labels";
import {
  TAB_BAR_PADDING_TOP,
  tabBarBottomPadding,
  tabBarHeight,
} from "@/components/navigation/tab-bar-metrics";
import {
  HeaderActionButton,
  SettingsPage,
} from "@/components/settings/settings-parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import { ListRow } from "@/components/ui/list-row";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectionBar, SelectModeHeader } from "@/components/ui/select-mode";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import {
  deleteGoals,
  getGoalsInfoSeen,
  markGoalsInfoSeen,
  reorderGoals,
  setCycleCloseNotice,
  useCycleCloseNotice,
  useGoals,
  useToday,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import type { GoalTab, GoalView } from "@/types";

/**
 * Goals (canvas Goals, Goals · Achieved, Goals · Empty), opened from Settings. Active | Achieved
 * tabs (the segmented control Insights' By category uses): the active goals as cards with
 * their progress, in the user's order (long-press to drag), or the achieved ones. + in the
 * header adds a goal; a tap on a goal opens it (`goals/[id]`), where it's edited. "How goals
 * work" opens by itself on the first visit (remembered in `settings`) and from the (i).
 *
 * A long-press on an achieved goal starts select mode: the header becomes ✕ · "2 selected" ·
 * Select all, a bar with Delete pins to the bottom, and Delete confirms before removing them.
 * Unselecting the last one, ✕, Android back or switching tabs leaves it.
 *
 * Under the active goals, a switch turns the "Cycle closed" notification on or off.
 */
export default function GoalsScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const today = useToday();
  const goals = useGoals(today);
  const cycleCloseNotice = useCycleCloseNotice();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<GoalTab>("active");
  const [infoOpen, setInfoOpen] = useState(() => !getGoalsInfoSeen());
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const active = goals.filter((view) => !view.achievedOn);
  const achieved = goals.filter((view) => view.achievedOn);
  // Only achieved goals still listed count as selected.
  const selectedGoals = achieved.filter((view) => picked.has(view.goal.id));
  const selected = new Set(selectedGoals.map((view) => view.goal.id));
  const count = selected.size;
  const selecting = tab === "achieved" && count > 0;

  const clearSelection = () => {
    setPicked(new Set());
    setConfirmingDelete(false);
  };
  const toggle = (view: GoalView) => {
    const next = new Set(selected);
    if (next.has(view.goal.id)) next.delete(view.goal.id);
    else next.add(view.goal.id);
    setPicked(next);
  };
  const changeTab = (next: GoalTab) => {
    clearSelection();
    setTab(next);
  };

  // Android back leaves select mode instead of leaving the screen.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setPicked(new Set());
      setConfirmingDelete(false);
      return true;
    });
    return () => sub.remove();
  }, [selecting]);

  const removeSelected = () => {
    setConfirmingDelete(false);
    const ids = selectedGoals.map((view) => view.goal.id);
    if (ids.length === 0) return;
    try {
      deleteGoals(ids);
    } catch {
      showSnackbar({ message: "Couldn't delete the goals", tone: "error" });
      return;
    }
    setPicked(new Set());
    triggerHaptic("medium");
    showSnackbar({
      message: goalsDeletedMessage(selectedGoals.map((view) => view.goal.name)),
      tone: "success",
      icon: "delete",
    });
  };

  const addGoal = () => setSheetOpen(true);
  const open = (view: GoalView) =>
    router.navigate({ pathname: "/goals/[id]", params: { id: view.goal.id } });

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
      header={
        selecting ? (
          <SelectModeHeader
            label={selectedCountLabel(count)}
            allSelected={count >= achieved.length}
            onCancel={clearSelection}
            onSelectAll={() =>
              setPicked(new Set(achieved.map((view) => view.goal.id)))
            }
          />
        ) : undefined
      }
      footer={
        selecting ? (
          // The tab bar's look: a card-coloured bar with a 2 px ink top edge.
          <View
            className="flex-row border-t-2 border-tab-bar-border bg-tab-bar px-2"
            style={{
              height: tabBarHeight(bottom),
              paddingTop: TAB_BAR_PADDING_TOP,
              paddingBottom: tabBarBottomPadding(bottom),
            }}
          >
            <SelectionBar
              label={selectedCountLabel(count)}
              deleteLabel={deleteGoalsTitle(count).replace("?", "")}
              onDelete={() => setConfirmingDelete(true)}
            />
          </View>
        ) : undefined
      }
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
            onChange={changeTab}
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
            <AchievedGoals
              goals={achieved}
              selected={selected}
              onPress={open}
              onToggle={toggle}
            />
          ) : (
            <GoalTabEmpty tab="achieved" />
          )}
          {tab === "active" ? (
            <Card variant="list" className="mt-2">
              <ListRow
                title={CYCLE_CLOSE_NOTICE_TITLE}
                subtitle={CYCLE_CLOSE_NOTICE_SUBTITLE}
                className="pl-4"
                trailing={
                  <Switch
                    checked={cycleCloseNotice}
                    onCheckedChange={(on) => {
                      try {
                        setCycleCloseNotice(on);
                      } catch {
                        showSnackbar({
                          message: "Couldn't save that",
                          tone: "error",
                        });
                      }
                    }}
                  />
                }
              />
            </Card>
          ) : null}
        </>
      )}

      <GoalSheet
        open={sheetOpen}
        target={{ kind: "new" }}
        onClose={() => setSheetOpen(false)}
      />
      <GoalsInfoDialog open={infoOpen} onClose={closeInfo} />
      <AlertDialog
        open={confirmingDelete && count > 0}
        onOpenChange={(open) => {
          if (!open) setConfirmingDelete(false);
        }}
      >
        {confirmingDelete && count > 0 ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{deleteGoalsTitle(count)}</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteGoalsDescription(count)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                <Text>Cancel</Text>
              </AlertDialogCancel>
              <AlertDialogAction variant="destructive" onPress={removeSelected}>
                <Text>Delete</Text>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </SettingsPage>
  );
}
