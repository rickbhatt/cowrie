import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { Platform } from "react-native";

import { fromCalendarDate, toCalendarDate } from "@/domain/dates";
import { useOverlayHold } from "@/lib/overlays";
import { useColorScheme, useThemeColors } from "@/theme";
import type { CalendarDate } from "@/types";

/**
 * Whether the system date picker opens as its own dialog (Android) or sits inline in the
 * screen (iOS), so the caller knows whether to make room for it.
 */
export const DATE_PICKER_IS_DIALOG = Platform.OS === "android";

/**
 * The system date picker, themed with the brand accent. On Android it is a Material dialog
 * that opens on mount: render it while picking and unmount it from `onChange`/`onClose`. On
 * iOS it is an inline calendar that reports each pick through `onChange`.
 */
export function DatePicker({
  value,
  onChange,
  onClose,
  minimumDate,
  maximumDate,
}: {
  value: CalendarDate;
  onChange: (date: CalendarDate) => void;
  /** The Android dialog was dismissed without picking. */
  onClose?: () => void;
  minimumDate?: CalendarDate;
  maximumDate?: CalendarDate;
}) {
  const colors = useThemeColors();
  const scheme = useColorScheme();
  // The Android dialog is up while this is mounted; the iOS calendar sits in the screen.
  useOverlayHold(DATE_PICKER_IS_DIALOG);
  return (
    <DateTimePicker
      value={fromCalendarDate(value)}
      mode="date"
      display={DATE_PICKER_IS_DIALOG ? "default" : "inline"}
      presentation={DATE_PICKER_IS_DIALOG ? "dialog" : "inline"}
      minimumDate={minimumDate ? fromCalendarDate(minimumDate) : undefined}
      maximumDate={maximumDate ? fromCalendarDate(maximumDate) : undefined}
      accentColor={colors.brand}
      themeVariant={scheme}
      onValueChange={(_event, date) => onChange(toCalendarDate(date))}
      onDismiss={onClose}
      // The Android dialog's host view is empty but still a flex child: in a column with a
      // gap (a sheet's body) mounting it added one more gap and the sheet jumped. Absolute
      // children take no part in flex layout or gaps.
      style={DATE_PICKER_IS_DIALOG ? { position: "absolute" } : undefined}
    />
  );
}
