import { useState } from "react";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  Sheet,
  SheetActions,
  type useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { DateButton } from "@/components/ui/date-button";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { Text } from "@/components/ui/text";
import { changeCycleEnd, useActiveLedger } from "@/data";
import { changeCycleEnd as planCycleEnd } from "@/domain/cycles";
import { addDays, formatDateRange, formatDayHeading } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { CalendarDate, Cycle } from "@/types";

import { cycleEndPreview } from "./labels";

/** What the sheet shows; kept as it was while the sheet slides away after Save. */
type Shown = {
  subtitle: string;
  endLabel: string;
  preview: ReturnType<typeof cycleEndPreview>;
};

/**
 * Cycle end date (Settings › Cycle). Picks the current cycle's end with the system date
 * picker, from yesterday (or the cycle's start, if later) with no upper limit, and previews
 * the result: this cycle with its new end and the next cycle repeating the new range. Ending
 * yesterday starts a new cycle today that repeats the range from before.
 *
 * Save moves the end through `changeCycleEnd`; it stays disabled until the picked end differs
 * from the cycle's own (and stays enabled while the sheet slides away after Save). Look follows
 * the canvas SalaryDaySheet (title row, brand-soft "Next cycle" card, info note, Save).
 */
export function CycleEndSheet({
  sheet,
  current,
  today,
  onClose,
}: {
  /** From `useControlledSheet`, so the sheet knows it's closing from the moment it is. */
  sheet: ReturnType<typeof useControlledSheet>;
  /** The cycle containing today. */
  current: Cycle;
  today: CalendarDate;
  onClose: () => void;
}) {
  const ledger = useActiveLedger();
  /** The picked end; null until the user picks one (the cycle's own end). */
  const [picked, setPicked] = useState<CalendarDate | null>(null);
  /** iOS shows its inline calendar in place of the form; Android opens a dialog. */
  const [pane, setPane] = useState<"form" | "date">("form");
  const [pickingDate, setPickingDate] = useState(false);
  const [frozen, setFrozen] = useState<Shown | null>(null);

  const yesterday = addDays(today, -1);
  const earliest =
    current.startDate > yesterday ? current.startDate : yesterday;
  const end = picked !== null && picked >= earliest ? picked : current.endDate;

  const view: Shown = frozen ?? {
    subtitle: formatDateRange(current.startDate, current.endDate),
    endLabel: formatDayHeading(end, today),
    preview: cycleEndPreview(
      planCycleEnd(current, today, end, ledger.cycleStartDay),
    ),
  };

  const reset = () => {
    setPicked(null);
    setPane("form");
    setPickingDate(false);
    setFrozen(null);
  };

  const openDate = () => {
    if (DATE_PICKER_IS_DIALOG) setPickingDate(true);
    else setPane("date");
  };

  const pickDate = (date: CalendarDate) => {
    setPickingDate(false);
    setPicked(date);
    setPane("form");
  };

  const save = () => {
    if (end !== current.endDate) {
      try {
        changeCycleEnd(end, today);
      } catch {
        showSnackbar({ message: "Couldn't change the cycle", tone: "error" });
        return;
      }
      setFrozen(view);
      showSnackbar({ message: "Cycle updated", tone: "success" });
    }
    onClose();
  };

  return (
    <Sheet
      {...sheet}
      title={pane === "date" ? "Pick an end date" : "Cycle end date"}
      subtitle={pane === "form" ? view.subtitle : undefined}
      onBack={pane === "date" ? () => setPane("form") : undefined}
      onDismiss={() => {
        sheet.onDismiss();
        reset();
      }}
      className={cn(pane === "date" && "pb-1")}
      actions={
        pane === "form" ? (
          <SheetActions>
            <Button
              size="action"
              className="flex-1"
              disabled={frozen === null && end === current.endDate}
              onPress={save}
            >
              Save
            </Button>
          </SheetActions>
        ) : undefined
      }
    >
      {pane === "date" ? (
        <DatePicker value={end} onChange={pickDate} minimumDate={earliest} />
      ) : (
        <>
          <View className="flex-row items-center justify-between gap-3">
            <Text className="text-[17px] font-extrabold">Ends on</Text>
            <DateButton label={view.endLabel} onPress={openDate} />
          </View>

          <View
            accessibilityLabel={`This cycle ${view.preview.thisCycle}. Next cycle ${view.preview.next}, ${view.preview.repeat}`}
            className="gap-2 rounded-list bg-brand-soft px-[18px] py-4"
          >
            <Text className="text-xs font-extrabold tracking-[0.4px] text-brand-strong uppercase">
              Next cycle
            </Text>
            <View className="flex-row justify-between gap-3">
              <Text className="text-sm font-bold text-brand-strong">
                This cycle
              </Text>
              <Text className="text-sm font-bold text-brand-strong">
                {view.preview.thisCycle}
              </Text>
            </View>
            <View className="flex-row items-baseline justify-between gap-3">
              <Text className="shrink text-sm font-bold">
                {view.preview.repeat}
              </Text>
              <Text className="text-[17px] font-extrabold">
                {view.preview.next}
              </Text>
            </View>
          </View>

          <View className="flex-row items-start gap-2.5">
            <DynamicIcon
              {...ICONS.info}
              size={16}
              className="mt-0.5 text-muted-foreground"
            />
            <Text className="flex-1 text-[13px] leading-[19px] font-semibold text-muted-foreground">
              {view.preview.note}
            </Text>
          </View>

          {pickingDate ? (
            <DatePicker
              value={end}
              onChange={pickDate}
              onClose={() => setPickingDate(false)}
              minimumDate={earliest}
            />
          ) : null}
        </>
      )}
    </Sheet>
  );
}
