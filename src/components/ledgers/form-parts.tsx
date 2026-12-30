import { Pressable, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import { formatAmountInput, RUPEE } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";

/** One "What it tracks" row: the switch's name over what it means for this ledger. */
export function TrackRow({
  title,
  caption,
  checked,
  onCheckedChange,
}: {
  title: string;
  /** Wraps to two lines, unlike a `ListRow`'s. */
  caption: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <View className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-[15px] font-bold">{title}</Text>
        <Text className="text-xs leading-4 font-semibold text-muted-foreground">
          {caption}
        </Text>
      </View>
      <Switch
        accessibilityLabel={title}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </View>
  );
}

/**
 * A date in the "Dates and budget" grid (60, raised, r16): a caption over the day and a
 * calendar. With `onClear` a set date shows a ✕ instead, which removes it. Without `onPress`
 * the date can't change.
 */
export function PeriodDateField({
  caption,
  label,
  onPress,
  onClear,
}: {
  caption: string;
  label: string;
  onPress?: () => void;
  onClear?: () => void;
}) {
  const text = (
    <View className="min-w-0 flex-1 gap-px">
      <Text className="text-xs font-bold text-muted-foreground">{caption}</Text>
      <Text className="text-base font-extrabold" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  const box =
    "h-[60px] flex-row items-center gap-2 rounded-button border-[1.5px] border-ink bg-raised pr-3 pl-3.5";
  if (!onPress) {
    return (
      <View className="flex-1">
        <View
          accessible
          accessibilityLabel={`${caption}: ${label}`}
          className={box}
        >
          {text}
        </View>
      </View>
    );
  }
  return (
    <View className="flex-1">
      <StyledPressableScale
        accessibilityRole="button"
        accessibilityLabel={`${caption}: ${label}`}
        accessibilityHint="Opens the calendar"
        onPress={() => {
          triggerHaptic("selection");
          onPress();
        }}
        className={box}
      >
        {text}
        {onClear ? (
          <View className="w-[18px]" />
        ) : (
          <DynamicIcon
            {...ICONS.calendar}
            size={18}
            className="text-muted-foreground"
          />
        )}
      </StyledPressableScale>
      {onClear ? (
        // Beside the field's button, not inside it, so each is its own control.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove the end date"
          onPress={() => {
            triggerHaptic("selection");
            onClear();
          }}
          className="absolute inset-y-0 right-0 w-11 items-center justify-center active:opacity-70"
        >
          <DynamicIcon
            {...ICONS.close}
            size={18}
            className="text-muted-foreground"
          />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The budget in the same grid: a caption over a rupee amount on the decimal-pad. */
export function PeriodBudgetField({
  value,
  onChangeText,
}: {
  /** The amount as typed, already grouped. */
  value: string;
  onChangeText: (text: string) => void;
}) {
  return (
    <View className="h-[60px] justify-center gap-px rounded-button border-[1.5px] border-ink bg-raised px-3.5">
      <Text className="text-xs font-bold text-muted-foreground">Budget</Text>
      <View className="flex-row items-center">
        <Text className="text-base font-extrabold">{RUPEE}</Text>
        <TextInput
          accessibilityLabel="Budget amount"
          value={value}
          format={formatAmountInput}
          onChangeText={onChangeText}
          placeholder="0"
          keyboardType="decimal-pad"
          returnKeyType="done"
          className="h-6 flex-1 text-base font-extrabold tabular-nums"
        />
      </View>
    </View>
  );
}

/** Personal's note: why it has no Members and no Delete, and what its switches do to goals. */
export function PersonalCard() {
  return (
    <View className="flex-row gap-3 rounded-card border-[1.5px] border-ink bg-card p-4">
      <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-raised">
        <DynamicIcon {...ICONS.lock} size={18} className="text-foreground" />
      </View>
      <Text className="flex-1 text-xs leading-[19px] font-semibold text-muted-foreground">
        <Text className="text-xs leading-[19px] font-extrabold text-foreground">
          Personal stays on this phone.
        </Text>
        {
          " It can't be shared or deleted, and it's the only ledger that fills your goals. With Cycles or Income off, goals stop filling until you turn them back on."
        }
      </Text>
    </View>
  );
}
