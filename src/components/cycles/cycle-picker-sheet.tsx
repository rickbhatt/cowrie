import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import { StyledPressableScale } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import {
  useActiveLedger,
  useCycleList,
  useToday,
  type CycleListItem,
} from "@/data";
import { formatDateRange } from "@/domain/dates";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { ICONS } from "@/theme";

import { cyclePickerSubtitle, cycleSpentCaption } from "./labels";

/** How many cycles the picker lists; "View all cycles" opens the rest. */
export const CYCLE_PICKER_LIMIT = 6;

function CycleRow({
  item,
  selected,
  onPress,
}: {
  item: CycleListItem;
  selected: boolean;
  onPress: () => void;
}) {
  const dates = formatDateRange(item.cycle.startDate, item.cycle.endDate);
  const caption = cycleSpentCaption(item.spentPaise, item.spentOfIncome);
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${dates}${item.isCurrent ? ", current cycle" : ""}. ${caption}`}
      onPress={onPress}
      className={cn(
        "min-h-11 flex-row items-center gap-3 rounded-2xl p-3",
        selected && "bg-brand-soft",
      )}
    >
      <View className="flex-1 gap-[3px]">
        <View className="flex-row items-center gap-2">
          <Text className="text-[15px] font-extrabold tabular-nums">
            {dates}
          </Text>
          {item.isCurrent ? (
            <View className="rounded-full bg-card px-2 py-0.5">
              <Text className="text-[11px] font-extrabold text-brand-strong">
                Current
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="text-xs font-semibold text-muted-foreground tabular-nums">
          {caption}
        </Text>
      </View>
      <ProgressBar
        size="sm"
        value={item.spentOfIncome ?? 0}
        className="w-11"
      />
      <View
        className={cn(
          "size-[22px] items-center justify-center rounded-full",
          selected ? "bg-brand" : "border-2 border-border-strong",
        )}
      >
        {selected ? (
          <DynamicIcon
            {...ICONS.check}
            size={14}
            className="text-primary-foreground"
          />
        ) : null}
      </View>
    </StyledPressableScale>
  );
}

/**
 * The cycle picker (canvas CyclePicker): the latest cycles, newest first, each with what was
 * spent and its share of the income. Picking one shows it on Home, Expenses and Insights
 * (`useSelectedCycleStore`); picking the current cycle goes back to following today.
 * Driven by `useCyclePickerStore` and mounted once by the tabs layout.
 */
export function CyclePickerSheet({
  onViewAll,
}: {
  /** Opens the cycle history. The link is hidden without it. */
  onViewAll?: () => void;
}) {
  const isOpen = useCyclePickerStore((s) => s.open);
  const hide = useCyclePickerStore((s) => s.hide);
  const sheet = useControlledSheet(isOpen, hide);
  const today = useToday();
  const ledger = useActiveLedger();
  const items = useCycleList(today, CYCLE_PICKER_LIMIT);
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const select = useSelectedCycleStore((s) => s.select);

  // A selection that's gone (or older than the list) falls back to the current cycle,
  // as Home does.
  const selectedId =
    items.find((item) => item.cycle.id === selectedCycleId)?.cycle.id ??
    items.find((item) => item.isCurrent)?.cycle.id;

  const pick = (item: CycleListItem) => {
    triggerHaptic("selection");
    select(item.isCurrent ? null : item.cycle.id);
    hide();
  };

  return (
    <Sheet
      {...sheet}
      title="Choose cycle"
      subtitle={cyclePickerSubtitle(ledger.cycleStartDay)}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Cycles"
        className="-mx-1 gap-1"
      >
        {items.map((item) => (
          <CycleRow
            key={item.cycle.id}
            item={item}
            selected={item.cycle.id === selectedId}
            onPress={() => pick(item)}
          />
        ))}
      </View>
      {onViewAll ? (
        <StyledPressableScale
          accessibilityRole="link"
          onPress={() => {
            hide();
            onViewAll();
          }}
          className="h-12 flex-row items-center justify-center gap-1.5 rounded-[14px]"
        >
          <Text className="text-[15px] font-extrabold text-brand-strong">
            View all cycles
          </Text>
          <DynamicIcon
            {...ICONS.chevronRight}
            size={16}
            className="text-brand-strong"
          />
        </StyledPressableScale>
      ) : null}
    </Sheet>
  );
}
