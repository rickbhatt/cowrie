import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import { StyledPressableScale } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { useCycleList, useCycleRepeat, useToday } from "@/data";
import { formatDateRange } from "@/domain/dates";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { ICONS, useColorScheme } from "@/theme";
import type { CycleListItem } from "@/types";

import { cyclePickerSubtitle, cycleSpentCaption } from "./labels";

/** How many cycles the picker lists; older ones open from Cycle history. */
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
  const light = useColorScheme() === "light";
  const dates = formatDateRange(item.cycle.startDate, item.cycle.endDate);
  const caption = cycleSpentCaption(item.spentPaise, item.spentOfIncome);
  // Red once spending passed the income, as in Cycle history.
  const over = item.spentOfIncome !== null && item.spentOfIncome > 1;
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${dates}${item.isCurrent ? ", current cycle" : ""}. ${caption}`}
      onPress={onPress}
      className={cn(
        "min-h-11 flex-row items-center gap-3 p-3",
        light
          ? // A selected list item, not a button: soft yellow, ink outline, no shadow. Every
            // row keeps a 1.5 px outline (transparent when not selected) so nothing shifts.
            cn(
              "rounded-[14px] border-[1.5px]",
              selected ? "border-ink bg-brand-soft" : "border-transparent",
            )
          : cn("rounded-2xl", selected && "bg-brand-soft"),
      )}
    >
      <View className="flex-1 gap-[3px]">
        <View className="flex-row items-center gap-2">
          <Text className="text-[15px] font-extrabold tabular-nums">
            {dates}
          </Text>
          {item.isCurrent ? (
            <View
              className={cn(
                "rounded-full bg-card",
                light ? "px-2 py-[3px]" : "px-2 py-0.5",
              )}
            >
              <Text
                className={cn(
                  "font-extrabold",
                  light
                    ? "text-xs text-foreground"
                    : "text-[11px] text-brand-strong",
                )}
              >
                Current
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          className={cn(
            "text-xs text-muted-foreground tabular-nums",
            light && selected ? "font-bold" : "font-semibold",
          )}
        >
          {caption}
        </Text>
      </View>
      {light ? (
        // 44 × 8: the selected row's bar is outlined on white, the others sit on the track.
        // Ink fill, red once spending passed the income (the bar is spent ÷ income).
        <ProgressBar
          size={selected ? "miniOutlined" : "mini"}
          value={item.spentOfIncome ?? 0}
          fillClassName={over ? "bg-destructive" : "bg-ink"}
          className="w-11"
        />
      ) : (
        <ProgressBar
          size="sm"
          value={item.spentOfIncome ?? 0}
          fillClassName={over ? "bg-destructive" : "bg-brand"}
          className="w-11"
        />
      )}
      <View
        className={cn(
          "size-[22px] items-center justify-center rounded-full",
          "border-[1.5px]",
          selected ? "border-brand bg-brand" : "border-border-strong",
        )}
      >
        {selected ? (
          <DynamicIcon
            {...ICONS.check}
            size={14}
            className="text-background"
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
 * Driven by `useCyclePickerStore` and mounted once by the tabs layout. Only a selector:
 * the full list lives on the Cycle history screen (no "View all cycles" link here).
 */
export function CyclePickerSheet() {
  const isOpen = useCyclePickerStore((s) => s.open);
  const hide = useCyclePickerStore((s) => s.hide);
  const today = useToday();
  const items = useCycleList(today, CYCLE_PICKER_LIMIT);
  const selectedCycleId = useSelectedCycleStore((s) => s.cycleId);
  const select = useSelectedCycleStore((s) => s.select);

  return (
    <CycleChoiceSheet
      open={isOpen}
      onClose={hide}
      items={items}
      selectedId={selectedCycleId}
      onPick={(item) => select(item.isCurrent ? null : item.cycle.id)}
    />
  );
}

/**
 * The cycle picker's sheet for any list of cycles: `CyclePickerSheet` shows the latest few
 * and changes the cycle the tabs show; Export lists every cycle and keeps its own choice.
 * A `selectedId` that isn't in `items` (or null) marks the current cycle. Picking a cycle
 * calls `onPick`, then closes the sheet.
 */
export function CycleChoiceSheet({
  open,
  onClose,
  items,
  selectedId: wantedId,
  onPick,
}: {
  open: boolean;
  /** Called when the sheet has gone (closed by the user or after picking a cycle). */
  onClose: () => void;
  items: CycleListItem[];
  selectedId: string | null | undefined;
  onPick: (item: CycleListItem) => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const today = useToday();
  const repeat = useCycleRepeat(today);
  const light = useColorScheme() === "light";

  // A selection that's gone (or older than the list) falls back to the current cycle,
  // as Home does.
  const selectedId =
    items.find((item) => item.cycle.id === wantedId)?.cycle.id ??
    items.find((item) => item.isCurrent)?.cycle.id;

  const pick = (item: CycleListItem) => {
    triggerHaptic("selection");
    onPick(item);
    onClose();
  };

  return (
    <Sheet
      {...sheet}
      title="Choose cycle"
      subtitle={cyclePickerSubtitle(repeat)}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Cycles"
        className={cn("-mx-1", light ? "gap-1.5" : "gap-1")}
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
    </Sheet>
  );
}
