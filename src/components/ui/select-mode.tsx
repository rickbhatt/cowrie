import { View } from "react-native";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/*
 * Select mode's shared pieces (Expenses list, achieved goals): the header row, the Delete
 * bar and the check circle on each row. Screens own the selection; these only draw it.
 */

/**
 * The header's top row in select mode: ✕ (leave select mode) · "3 selected" · "Select all"
 * (hidden once everything listed is selected).
 */
export function SelectModeHeader({
  label,
  allSelected,
  onCancel,
  onSelectAll,
}: {
  /** "3 selected". */
  label: string;
  allSelected: boolean;
  onCancel: () => void;
  onSelectAll: () => void;
}) {
  return (
    <View className="min-h-[52px] flex-row items-center gap-3">
      <StyledPressableScale
        accessibilityRole="button"
        accessibilityLabel="Cancel selection"
        onPress={() => {
          triggerHaptic("light");
          onCancel();
        }}
        className="size-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-card"
      >
        <DynamicIcon {...ICONS.close} size={20} className="text-foreground" />
      </StyledPressableScale>
      <Text
        variant="title"
        className="flex-1 tabular-nums"
        numberOfLines={1}
        accessibilityLiveRegion="polite"
      >
        {label}
      </Text>
      {allSelected ? null : (
        <Button
          variant="ghost"
          size="sm"
          labelClassName="text-[15px] font-extrabold text-brand-text"
          onPress={onSelectAll}
        >
          Select all
        </Button>
      )}
    </View>
  );
}

/** The selection bar's contents: "3 selected" and Delete (which should confirm first). */
export function SelectionBar({
  label,
  deleteLabel,
  onDelete,
}: {
  /** "3 selected". */
  label: string;
  /** What a screen reader says for Delete: "Delete 3 expenses". */
  deleteLabel: string;
  onDelete: () => void;
}) {
  return (
    <View className="flex-1 flex-row items-center gap-3 px-3">
      <Text
        className="min-w-0 flex-1 text-[17px] font-extrabold tabular-nums"
        numberOfLines={1}
      >
        {label}
      </Text>
      <Button
        variant="destructive"
        size="action"
        haptic="medium"
        className="px-5"
        accessibilityLabel={deleteLabel}
        onPress={onDelete}
      >
        <DynamicIcon {...ICONS.delete} size={20} />
        <Text>Delete</Text>
      </Button>
    </View>
  );
}

/** The round check left of a row in select mode: an empty ring, or filled with a tick. */
export function SelectCheck({ checked }: { checked: boolean }) {
  return (
    <Animated.View
      entering={ZoomIn.duration(150)}
      exiting={ZoomOut.duration(120)}
      className={cn(
        "size-6 items-center justify-center rounded-full",
        checked
          ? "border-[1.5px] border-brand bg-brand"
          : "border-[1.5px] border-border-strong",
      )}
    >
      {checked ? (
        <DynamicIcon {...ICONS.check} size={14} className="text-background" />
      ) : null}
    </Animated.View>
  );
}
