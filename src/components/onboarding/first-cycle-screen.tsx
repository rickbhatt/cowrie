import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateButton } from "@/components/ui/date-button";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { startFirstCycle, useActiveLedger, useToday } from "@/data";
import {
  defaultFirstCycle,
  defaultFirstCycleEnd,
  planFirstCycle,
} from "@/domain/cycles";
import { formatDayHeading } from "@/domain/dates";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { CalendarDate } from "@/types";

import { firstCyclePreview } from "./labels";

type Field = "start" | "end";

/**
 * First launch: the user picks the first cycle's start and end dates. The start can be in
 * the past (income already arrived) and the end is today or later, so the cycle contains
 * today. It starts as today to a calendar month later; until the end is picked it follows
 * the start. A live preview shows the range and how the next cycles repeat it. Continue
 * creates the cycle, and the app moves on to the tabs.
 *
 * Layout follows the canvas OnbSalary board (title, card, brand-soft preview, Continue),
 * with two date rows in place of its day-of-month grid.
 */
export function FirstCycleScreen() {
  const today = useToday();
  const ledger = useActiveLedger();
  const { top, bottom } = useSafeAreaInsets();
  const [start, setStart] = useState<CalendarDate>(
    () => defaultFirstCycle(today).startDate,
  );
  /** The picked end; null until the user picks one (it then follows the start). */
  const [pickedEnd, setPickedEnd] = useState<CalendarDate | null>(null);
  const [picking, setPicking] = useState<Field | null>(null);
  const [saving, setSaving] = useState(false);

  // Keep the range around today if the day changes while the screen is open.
  const startDate = start > today ? today : start;
  const endDate =
    pickedEnd !== null && pickedEnd >= today
      ? pickedEnd
      : defaultFirstCycleEnd(startDate, today);
  const first = planFirstCycle(
    { startDate, endDate },
    today,
    ledger.cycleStartDay,
  );
  const preview = firstCyclePreview(first);

  const pick = (field: Field, date: CalendarDate) => {
    if (field === "start") setStart(date);
    else setPickedEnd(date);
    setPicking(null);
  };

  const toggle = (field: Field) =>
    setPicking((open) =>
      open === field && !DATE_PICKER_IS_DIALOG ? null : field,
    );

  const save = () => {
    if (saving) return;
    setSaving(true);
    try {
      startFirstCycle(first.cycle, today);
    } catch {
      setSaving(false);
      showSnackbar({ message: "Couldn't start the cycle", tone: "error" });
    }
  };

  const picker =
    picking === null ? null : (
      <DatePicker
        key={picking}
        value={picking === "start" ? startDate : endDate}
        onChange={(date) => pick(picking, date)}
        onClose={() => setPicking(null)}
        minimumDate={picking === "end" ? today : undefined}
        maximumDate={picking === "start" ? today : undefined}
      />
    );

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow px-6"
        contentContainerStyle={{ paddingTop: top + 56, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-2.5">
          <Text
            role="heading"
            className="text-[30px] leading-[35px] font-extrabold tracking-[-0.8px]"
          >
            When does your first cycle run?
          </Text>
          <Text className="text-[15px] leading-[22px] text-muted-foreground">
            Pick the dates your income covers. Each new cycle repeats this
            range. You can move this cycle&apos;s end date later in Settings ›
            Cycle.
          </Text>
        </View>

        <Card variant="list" className="mt-7 overflow-hidden py-0">
          <ListRow
            title="Starts on"
            titleClassName="font-extrabold"
            className="min-h-[60px]"
            trailing={
              <DateButton
                label={formatDayHeading(startDate, today)}
                onPress={() => toggle("start")}
              />
            }
          />
          {picking === "start" && !DATE_PICKER_IS_DIALOG ? picker : null}
          <ListDivider />
          <ListRow
            title="Ends on"
            titleClassName="font-extrabold"
            className="min-h-[60px]"
            trailing={
              <DateButton
                label={formatDayHeading(endDate, today)}
                onPress={() => toggle("end")}
              />
            }
          />
          {picking === "end" && !DATE_PICKER_IS_DIALOG ? picker : null}
        </Card>
        <Text className="mt-3 px-1 text-xs leading-[17px] font-semibold text-muted-foreground">
          The start can be in the past. The end has to be today or later.
        </Text>

        <View
          accessibilityLabel={`Your first cycle ${preview.range}, ${preview.repeat}`}
          className="mt-4 flex-row items-center gap-3.5 rounded-list bg-brand-soft px-[18px] py-4"
        >
          <View className="size-10 items-center justify-center rounded-xl bg-card">
            <DynamicIcon {...ICONS.calendar} size={20} className="text-brand" />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-[13px] font-semibold text-brand-strong">
              Your first cycle
            </Text>
            <Text className="text-lg font-extrabold">{preview.range}</Text>
            <Text className="text-[13px] font-semibold text-muted-foreground">
              {preview.repeat}
            </Text>
          </View>
        </View>

        {DATE_PICKER_IS_DIALOG ? picker : null}
      </ScrollView>

      <View className="px-6 pt-2" style={{ paddingBottom: bottom + 24 }}>
        <Button
          size="xl"
          labelClassName="text-[17px]"
          onPress={save}
          disabled={saving}
        >
          Continue
        </Button>
      </View>
    </View>
  );
}
