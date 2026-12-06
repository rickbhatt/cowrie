import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { CycleAmountSheet } from "@/components/goals/cycle-amount-sheet";
import { goalHistory } from "@/components/goals/detail-labels";
import {
  GoalHeading,
  GoalHistory,
  GoalProgressCard,
  PinRow,
} from "@/components/goals/goal-detail";
import { GoalMoneySheet } from "@/components/goals/goal-money-sheet";
import { GoalSheet } from "@/components/goals/goal-sheet";
import {
  DELETE_GOAL_DESCRIPTION,
  deleteGoalTitle,
  goalAchievedMessage,
  goalDeletedMessage,
  goalReopenedMessage,
  markAchievedDescription,
  markAchievedTitle,
} from "@/components/goals/labels";
import { useReachedCelebration } from "@/components/goals/use-reached-celebration";
import { BackButton } from "@/components/income/income-list";
import { askForReviewAfterGoal } from "@/components/review/review-prompt";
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
import { StyledPressableScale } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import {
  deleteGoal,
  markGoalAchieved,
  pinGoal,
  unmarkGoalAchieved,
  unpinGoal,
  useGoal,
  usePinnedGoal,
  useToday,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { celebrateWithConfetti } from "@/stores/confetti.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { GoalEntry, GoalHistoryRow, GoalMoneyKind } from "@/types";

type CycleRow = Extract<GoalHistoryRow, { kind: "cycle" }>;

/**
 * Mark as achieved goes back first and marks the goal once the screen has gone, so the
 * card visibly folds out of the list behind it as confetti falls and the snackbar rises.
 */
const MARK_AFTER_BACK_MS = 400;

/**
 * The header's Edit button, or Delete for an achieved goal (which can't be edited): a 44
 * outlined square, like Back.
 */
function HeaderButton({
  kind,
  onPress,
}: {
  kind: "edit" | "delete";
  onPress: () => void;
}) {
  const edit = kind === "edit";
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={edit ? "Edit goal" : "Delete goal"}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card"
    >
      <DynamicIcon
        {...(edit ? ICONS.edit : ICONS.delete)}
        size={19}
        className={edit ? "text-foreground" : "text-destructive"}
      />
    </StyledPressableScale>
  );
}

/**
 * One goal (canvas Goal detail), opened from the Goals list: what's saved against the
 * target, Show on Home, and its History. A finished cycle opens its amount for this goal; a
 * deposit or withdrawal opens it to edit; "+ Add money" and "− Take out" add one. Edit opens the goal sheet,
 * whose Delete brings the user back to Goals. Once the target is reached, Mark as achieved
 * (after a confirmation) closes the goal and moves it to Achieved; reaching it while this
 * screen is open plays the celebration. An achieved goal is read-only: no Edit, Show on
 * Home, Add money or Take out, and its History rows don't open; it offers Reopen goal, and
 * Delete in the header.
 */
export default function GoalDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const today = useToday();
  const view = useGoal(id, today);
  const pinned = usePinnedGoal(today);

  const [editing, setEditing] = useState(false);
  const [cycleOpen, setCycleOpen] = useState(false);
  const [cycleRow, setCycleRow] = useState<CycleRow | null>(null);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [moneyEntry, setMoneyEntry] = useState<GoalEntry | null>(null);
  const [moneyKind, setMoneyKind] = useState<GoalMoneyKind>("add");
  // Deleting the goal from the sheet leaves this screen; until it's gone, keep it blank
  // rather than flash "Goal not found".
  const [deleted, setDeleted] = useState(false);
  const [marking, setMarking] = useState(false);
  const [confirmingMark, setConfirmingMark] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const celebration = useReachedCelebration(
    view,
    editing || cycleOpen || moneyOpen,
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/goals");
  };

  const setPinned = (next: boolean) => {
    if (!view) return;
    try {
      if (next) pinGoal(view.goal.id);
      else unpinGoal();
    } catch {
      showSnackbar({ message: "Couldn't change Home", tone: "error" });
    }
  };

  const markAchieved = () => {
    setConfirmingMark(false);
    if (!view || marking) return;
    setMarking(true);
    const { id: goalId, name, color } = view.goal;
    goBack();
    setTimeout(() => {
      try {
        markGoalAchieved(goalId);
        triggerHaptic("success");
        celebrateWithConfetti(color);
        showSnackbar({ message: goalAchievedMessage(name), tone: "success" });
        askForReviewAfterGoal();
      } catch {
        showSnackbar({ message: "Couldn't mark the goal", tone: "error" });
      }
    }, MARK_AFTER_BACK_MS);
  };

  const reopen = () => {
    if (!view) return;
    try {
      unmarkGoalAchieved(view.goal.id);
    } catch {
      showSnackbar({ message: "Couldn't reopen the goal", tone: "error" });
      return;
    }
    triggerHaptic("light");
    showSnackbar({
      message: goalReopenedMessage(view.goal.name),
      tone: "success",
    });
  };

  const remove = () => {
    setConfirmingDelete(false);
    if (!view) return;
    const { id: goalId, name } = view.goal;
    try {
      deleteGoal(goalId);
    } catch {
      showSnackbar({ message: "Couldn't delete the goal", tone: "error" });
      return;
    }
    triggerHaptic("medium");
    setDeleted(true);
    goBack();
    showSnackbar({
      message: goalDeletedMessage(name),
      tone: "success",
      icon: "delete",
    });
  };

  const openRow = (row: GoalHistoryRow) => {
    switch (row.kind) {
      case "cycle":
        setCycleRow(row);
        setCycleOpen(true);
        break;
      case "deposit":
        setMoneyEntry(row.entry);
        setMoneyOpen(true);
        break;
      case "starting":
        setEditing(true);
        break;
      case "running":
        break;
    }
  };

  const openMoney = (kind: GoalMoneyKind) => {
    setMoneyEntry(null);
    setMoneyKind(kind);
    setMoneyOpen(true);
  };

  if (!view && deleted) return <View className="flex-1 bg-background" />;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center gap-3">
          <BackButton onPress={goBack} />
          <View className="flex-1" />
          {view ? (
            view.achievedOn ? (
              <HeaderButton
                kind="delete"
                onPress={() => setConfirmingDelete(true)}
              />
            ) : (
              <HeaderButton kind="edit" onPress={() => setEditing(true)} />
            )
          ) : null}
        </View>

        {view ? (
          <>
            <GoalHeading view={view} />
            <GoalProgressCard
              view={view}
              celebration={celebration}
              onMarkAchieved={() => setConfirmingMark(true)}
              onReopen={reopen}
            />
            {view.achievedOn ? null : (
              <PinRow
                view={view}
                otherPinnedName={
                  pinned && pinned.goal.id !== view.goal.id
                    ? pinned.goal.name
                    : null
                }
                onChange={setPinned}
              />
            )}
            <GoalHistory
              rows={goalHistory(view)}
              closed={view.achievedOn !== null}
              canTakeOut={view.progress.savedPaise > 0}
              onAddMoney={() => openMoney("add")}
              onTakeOut={() => openMoney("take")}
              onPressRow={openRow}
            />
          </>
        ) : (
          <View className="flex-1 justify-center">
            <EmptyState
              title="Goal not found"
              description="It may have been deleted."
              actionLabel="Back to Goals"
              onAction={goBack}
            />
          </View>
        )}
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />

      {view && !view.achievedOn ? (
        <>
          <GoalSheet
            open={editing}
            target={{ kind: "edit", goal: view.goal }}
            onClose={() => setEditing(false)}
            onDeleted={() => {
              setDeleted(true);
              goBack();
            }}
          />
          <CycleAmountSheet
            open={cycleOpen}
            goal={view.goal}
            row={cycleRow}
            onClose={() => setCycleOpen(false)}
          />
          <GoalMoneySheet
            open={moneyOpen}
            goal={view.goal}
            savedPaise={view.progress.savedPaise}
            entry={moneyEntry}
            kind={moneyKind}
            onClose={() => setMoneyOpen(false)}
          />
        </>
      ) : null}
      {view ? (
        <>
          <AlertDialog open={confirmingMark} onOpenChange={setConfirmingMark}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {markAchievedTitle(view.goal.name)}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {markAchievedDescription(view.progress.savedPaise)}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  <Text>Cancel</Text>
                </AlertDialogCancel>
                <AlertDialogAction onPress={markAchieved}>
                  <Text>Mark achieved</Text>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog
            open={confirmingDelete}
            onOpenChange={setConfirmingDelete}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {deleteGoalTitle(view.goal.name)}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {DELETE_GOAL_DESCRIPTION}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  <Text>Cancel</Text>
                </AlertDialogCancel>
                <AlertDialogAction variant="destructive" onPress={remove}>
                  <Text>Delete</Text>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </View>
  );
}
