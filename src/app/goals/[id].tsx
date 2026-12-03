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
import { BackButton } from "@/components/income/income-list";
import { StyledPressableScale } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  pinGoal,
  unpinGoal,
  useGoal,
  usePinnedGoal,
  useToday,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { GoalEntry, GoalHistoryRow } from "@/types";

type CycleRow = Extract<GoalHistoryRow, { kind: "cycle" }>;

/** The header's Edit button: a 44 outlined square, like Back. */
function EditButton({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel="Edit goal"
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card"
    >
      <DynamicIcon {...ICONS.edit} size={19} className="text-foreground" />
    </StyledPressableScale>
  );
}

/**
 * One goal (canvas Goal detail), opened from the Goals list: what's saved against the
 * target, Show on Home, and its History. A finished cycle opens its amount for this goal; a
 * deposit or withdrawal opens it to edit; "+ Add money" adds one. Edit opens the goal sheet,
 * whose Delete brings the user back to Goals.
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
  // Deleting the goal from the sheet leaves this screen; until it's gone, keep it blank
  // rather than flash "Goal not found".
  const [deleted, setDeleted] = useState(false);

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

  const addMoney = () => {
    setMoneyEntry(null);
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
          {view ? <EditButton onPress={() => setEditing(true)} /> : null}
        </View>

        {view ? (
          <>
            <GoalHeading view={view} />
            <GoalProgressCard view={view} />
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
              onAddMoney={addMoney}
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

      {view ? (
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
            onClose={() => setMoneyOpen(false)}
          />
        </>
      ) : null}
    </View>
  );
}
