import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  goalAmount,
  goalCardLabel,
  goalPercent,
} from "@/components/goals/labels";
import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { ICONS, useCategoryColor } from "@/theme";
import type { GoalView } from "@/types";

/**
 * The goal pinned to Home (canvas Home · Pinned goal): tile, name, percent and a chevron,
 * a bar in the goal's hue, and "₹X of ₹Y". A tap opens the goal. Home shows it only while
 * a goal is pinned; there's no empty state.
 */
export function PinnedGoalCard({
  view,
  onPress,
}: {
  view: GoalView;
  onPress: () => void;
}) {
  const { goal, progress } = view;
  const { solid } = useCategoryColor(goal.color);
  const percent = goalPercent(progress.ratio);
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={goalCardLabel({
        name: goal.name,
        percent,
        savedPaise: progress.savedPaise,
        targetPaise: progress.targetPaise,
        status: null,
        pinned: false,
      })}
      className="mt-1 gap-2.5 rounded-list px-4 py-3.5"
    >
      <View className="flex-row items-center gap-3">
        <CategoryTile color={goal.color} icon={goal.icon} size="sm" />
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 text-[15px] font-extrabold"
        >
          {goal.name}
        </Text>
        <Text className="text-[15px] font-extrabold tabular-nums">
          {percent}
        </Text>
        <DynamicIcon
          {...ICONS.chevronRight}
          size={16}
          className="text-foreground"
        />
      </View>
      <ProgressBar
        size="goalCompact"
        value={progress.ratio ?? 0}
        fillColor={solid}
      />
      <Text
        numberOfLines={1}
        className="text-xs font-bold text-muted-foreground tabular-nums"
      >
        <Text className="text-xs font-extrabold text-foreground">
          {goalAmount(progress.savedPaise)}
        </Text>
        {` of ${goalAmount(progress.targetPaise)}`}
      </Text>
    </Card>
  );
}
