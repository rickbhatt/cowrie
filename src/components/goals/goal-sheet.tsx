import { useState } from "react";
import { Keyboard, Pressable, View, type Insets } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { IconChoice } from "@/components/category/icon-choice";
import { chunk, swatchLabel } from "@/components/category/manage-labels";
import { swatchLayout } from "@/components/category/swatch-layout";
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
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { CategoryTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import {
  addGoal,
  deleteGoal,
  updateGoal,
  useCurrentCycle,
  useGoals,
  useToday,
} from "@/data";
import { formatDayMonthYear } from "@/domain/dates";
import {
  formatAmountInput,
  formatINR,
  parseRupees,
  RUPEE,
} from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { showSnackbar } from "@/stores/snackbar.store";
import { CATEGORY_COLOR_KEYS, ICONS, useCategoryColor } from "@/theme";
import type {
  CalendarDate,
  CategoryColor,
  CategoryIcon,
  Goal,
  GoalSheetTarget,
  Paise,
} from "@/types";

import {
  DELETE_GOAL_DESCRIPTION,
  deleteGoalTitle,
  GOAL_ICON_CHOICES,
  goalAddedMessage,
  goalDeletedMessage,
  NEW_GOAL_ICON,
  newGoalColor,
  startingHint,
} from "./labels";

type GoalForm = {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
  targetText: string;
  targetPaise: Paise | null;
  targetDate: CalendarDate | null;
  startingText: string;
  startingPaise: Paise | null;
};

/** The sheet's steps: the form and (iOS) picking the date. */
type GoalSheetPane = "form" | "date";

const ICON_COLUMNS = 7;

function amountText(paise: Paise): string {
  return paise === 0 ? "" : formatINR(paise, { symbol: false });
}

function startForm(target: GoalSheetTarget, goals: readonly Goal[]): GoalForm {
  if (target.kind === "edit") {
    const { goal } = target;
    return {
      name: goal.name,
      icon: goal.icon,
      color: goal.color,
      targetText: amountText(goal.targetPaise),
      targetPaise: goal.targetPaise,
      targetDate: goal.targetDate,
      startingText: amountText(goal.startingPaise),
      startingPaise: goal.startingPaise,
    };
  }
  return {
    name: "",
    icon: NEW_GOAL_ICON,
    color: newGoalColor(goals, CATEGORY_COLOR_KEYS),
    targetText: "",
    targetPaise: null,
    targetDate: null,
    startingText: "",
    startingPaise: null,
  };
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="text-xs font-extrabold tracking-[0.5px] text-muted-foreground uppercase">
      {children}
    </Text>
  );
}

/** A 60 tall raised tile with a small caption over its value (the sheet's four fields). */
const FIELD =
  "h-[60px] min-w-0 flex-1 rounded-button border-[1.5px] border-ink bg-raised";

/** Target / Already saved: a caption over "₹" and the amount, on the system decimal-pad. */
function AmountField({
  label,
  value,
  onChangeValue,
  className,
}: {
  label: string;
  value: string;
  onChangeValue: (text: string, paise: Paise | null) => void;
  className?: string;
}) {
  return (
    <View className={cn(FIELD, "justify-center gap-px px-3.5", className)}>
      <Text className="text-xs font-bold text-muted-foreground">{label}</Text>
      <View className="flex-row items-center">
        <Text
          className={cn(
            "text-base font-extrabold",
            value ? "text-foreground" : "text-placeholder",
          )}
        >
          {RUPEE}
        </Text>
        <TextInput
          value={value}
          format={formatAmountInput}
          onChangeText={(text) => onChangeValue(text, parseRupees(text))}
          placeholder="0"
          keyboardType="decimal-pad"
          returnKeyType="done"
          accessibilityLabel={label}
          className="h-6 flex-1 text-base font-extrabold tabular-nums"
        />
      </View>
    </View>
  );
}

/** Target date: a caption over the value, with a trailing icon. Opens the date picker. */
function PickerField({
  label,
  value,
  placeholder,
  icon,
  onPress,
  onClear,
  clearLabel,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  icon: "calendar";
  onPress: () => void;
  /** Shown while there's a value: an × in place of the icon that clears it. */
  onClear?: () => void;
  clearLabel?: string;
}) {
  const clearable = Boolean(value && onClear);
  return (
    <View className={cn(FIELD, "flex-row items-center")}>
      <StyledPressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? placeholder ?? ""}`}
        onPress={() => {
          triggerHaptic("selection");
          onPress();
        }}
        // Beside the ×, the text runs up to it: a full date ("26 Dec 2026") needs the room.
        className={cn(
          "h-full min-w-0 flex-1 flex-row items-center gap-2 pl-3.5",
          clearable ? "pr-0.5" : "pr-3",
        )}
      >
        <View className="min-w-0 flex-1 gap-px">
          <Text className="text-xs font-bold text-muted-foreground">
            {label}
          </Text>
          <Text
            numberOfLines={1}
            // Wide dates or a large system font: shrink a little before cutting it off.
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            className={cn(
              "text-base font-extrabold",
              value ? "text-foreground" : "text-placeholder",
            )}
          >
            {value ?? placeholder}
          </Text>
        </View>
        {clearable ? null : (
          <DynamicIcon
            {...ICONS[icon]}
            size={18}
            className="text-muted-foreground"
          />
        )}
      </StyledPressableScale>
      {clearable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={8}
          onPress={() => {
            triggerHaptic("selection");
            onClear?.();
          }}
          className="mr-2.5 size-7 items-center justify-center rounded-full active:opacity-60"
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

/** A colour dot; the picked one gets a 2 px ink ring 5 px outside it (as in the category sheet). */
function ColorChoice({
  color,
  selected,
  size,
  hitSlop,
  onPress,
}: {
  color: CategoryColor;
  selected: boolean;
  size: number;
  hitSlop: Insets;
  onPress: () => void;
}) {
  const { solid } = useCategoryColor(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatchLabel(color)}
      accessibilityState={{ checked: selected }}
      hitSlop={hitSlop}
      onPress={onPress}
      className="rounded-full active:opacity-70"
      style={{ backgroundColor: solid, width: size, height: size }}
    >
      {selected ? (
        <View
          pointerEvents="none"
          className="absolute -inset-[5px] rounded-full border-2 border-ink"
        />
      ) : null}
    </Pressable>
  );
}

/**
 * Add or edit a goal (canvas Goal sheet / New goal): a live tile beside the name; Target and
 * Target date (optional), then Already saved; then the colour row and the icon grid; then
 * (editing) Delete, and Add goal / Save. Amounts use the system decimal-pad.
 *
 * A new goal counts from the cycle it's created in (the data layer sets `countsFrom`; it's
 * never picked): savings from before then go in Already saved. Delete asks first; no Undo.
 */
export function GoalSheet({
  open,
  target,
  onClose,
  onDeleted,
}: {
  open: boolean;
  target: GoalSheetTarget;
  onClose: () => void;
  /** The goal was deleted (a screen showing it can leave). */
  onDeleted?: () => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const today = useToday();
  const goals = useGoals(today);
  const current = useCurrentCycle(today);
  const [form, setForm] = useState<GoalForm>(() =>
    startForm(
      target,
      goals.map((view) => view.goal),
    ),
  );
  const [pane, setPane] = useState<GoalSheetPane>("form");
  const [pickingDate, setPickingDate] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // A new goal starts typing its name, but only when the sheet opens: coming back from
  // the date remounts the form, and that mustn't raise the keyboard again.
  const [focusName, setFocusName] = useState(false);

  // Start fresh each time the sheet opens; closing keeps the form while it slides away.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm(
        startForm(
          target,
          goals.map((view) => view.goal),
        ),
      );
      setPane("form");
      setPickingDate(false);
      setConfirmingDelete(false);
      setFocusName(target.kind === "new");
    }
  }

  const editing = target.kind === "edit" ? target.goal : null;
  const canSave =
    form.name.trim() !== "" &&
    form.targetPaise !== null &&
    form.targetPaise > 0;

  // Until the row is measured, assume it's wide enough for 30 px dots.
  const [swatchRowWidth, setSwatchRowWidth] = useState(350);
  const swatches = swatchLayout(swatchRowWidth, CATEGORY_COLOR_KEYS.length);

  const update = (changes: Partial<GoalForm>) =>
    setForm((f) => ({ ...f, ...changes }));
  const pick = (changes: Partial<GoalForm>) => {
    triggerHaptic("selection");
    update(changes);
  };

  const save = () => {
    if (!canSave || form.targetPaise === null) return;
    const fields = {
      name: form.name,
      icon: form.icon,
      color: form.color,
      targetPaise: form.targetPaise,
      targetDate: form.targetDate,
      startingPaise: form.startingPaise ?? 0,
    };
    try {
      if (editing) updateGoal(editing.id, fields);
      else addGoal(fields, today);
    } catch {
      showSnackbar({ message: "Couldn't save the goal", tone: "error" });
      return;
    }
    Keyboard.dismiss();
    onClose();
    if (!editing) {
      showSnackbar({ message: goalAddedMessage(form.name), tone: "success" });
    }
  };

  const askToDelete = () => {
    Keyboard.dismiss();
    setConfirmingDelete(true);
  };

  const remove = () => {
    setConfirmingDelete(false);
    if (!editing) return;
    try {
      deleteGoal(editing.id);
    } catch {
      showSnackbar({ message: "Couldn't delete the goal", tone: "error" });
      return;
    }
    triggerHaptic("medium");
    onClose();
    onDeleted?.();
    showSnackbar({
      message: goalDeletedMessage(editing.name),
      tone: "success",
      icon: "delete",
    });
  };

  const openDate = () => {
    Keyboard.dismiss();
    setFocusName(false);
    if (DATE_PICKER_IS_DIALOG) setPickingDate(true);
    else setPane("date");
  };

  const pickDate = (targetDate: CalendarDate) => {
    setPickingDate(false);
    update({ targetDate });
    if (pane === "date") setPane("form");
  };

  const hint = startingHint(
    editing?.countsFrom ?? null,
    current?.startDate ?? null,
  );

  let content;
  let actions;
  if (pane === "date") {
    content = (
      <DatePicker
        value={form.targetDate ?? today}
        onChange={pickDate}
        minimumDate={today}
      />
    );
  } else {
    content = (
      <>
        <View className="flex-row items-center gap-3">
          <CategoryTile color={form.color} icon={form.icon} size="field" />
          <View className="h-12 flex-1 justify-center rounded-button border-[1.5px] border-ink bg-raised px-4">
            <TextInput
              value={form.name}
              onChangeText={(name) => update({ name })}
              accessibilityLabel="Goal name"
              placeholder="Goal name, e.g. New phone"
              autoFocus={focusName}
              autoCapitalize="sentences"
              maxLength={40}
              returnKeyType="done"
              className="h-full text-base font-bold"
            />
          </View>
        </View>

        <View className="gap-2.5">
          <View className="flex-row gap-2.5">
            <AmountField
              label="Target"
              value={form.targetText}
              onChangeValue={(targetText, targetPaise) =>
                update({ targetText, targetPaise })
              }
            />
            <PickerField
              label="Target date"
              // The whole date: the day decides which cycles count toward the plan.
              value={form.targetDate ? formatDayMonthYear(form.targetDate) : null}
              placeholder="Optional"
              icon="calendar"
              onPress={openDate}
              onClear={() => update({ targetDate: null })}
              clearLabel="Remove target date"
            />
          </View>
          <AmountField
            label="Already saved"
            value={form.startingText}
            onChangeValue={(startingText, startingPaise) =>
              update({ startingText, startingPaise })
            }
            className="flex-none"
          />
          <Text className="-mt-1 px-1 text-xs leading-[17px] font-semibold text-muted-foreground">
            {hint}
          </Text>
        </View>

        <View className="gap-2" accessibilityRole="radiogroup">
          <SectionLabel>Colour</SectionLabel>
          <View
            className="flex-row justify-between p-[5px]"
            onLayout={(e) => setSwatchRowWidth(e.nativeEvent.layout.width)}
          >
            {CATEGORY_COLOR_KEYS.map((color) => (
              <ColorChoice
                key={color}
                color={color}
                selected={color === form.color}
                size={Math.min(30, swatches.size)}
                hitSlop={swatches.hitSlop}
                onPress={() => pick({ color })}
              />
            ))}
          </View>
        </View>

        <View className="gap-2" accessibilityRole="radiogroup">
          <SectionLabel>Icon</SectionLabel>
          <View className="gap-1.5">
            {chunk(GOAL_ICON_CHOICES, ICON_COLUMNS).map((row, r) => (
              <View key={r} className="flex-row gap-1.5">
                {row.map((icon) => (
                  <IconChoice
                    key={icon}
                    icon={icon}
                    color={form.color}
                    selected={icon === form.icon}
                    onPress={() => pick({ icon })}
                    className="h-[42px] flex-1"
                  />
                ))}
                {Array.from({ length: ICON_COLUMNS - row.length }, (_, i) => (
                  <View key={`gap-${i}`} className="flex-1" />
                ))}
              </View>
            ))}
          </View>
        </View>

        {pickingDate ? (
          <DatePicker
            value={form.targetDate ?? today}
            onChange={pickDate}
            onClose={() => setPickingDate(false)}
            minimumDate={today}
          />
        ) : null}

        <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
          {editing ? (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{deleteGoalTitle(editing.name)}</AlertDialogTitle>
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
          ) : null}
        </AlertDialog>
      </>
    );
    actions = (
      <SheetActions>
        {editing ? (
          <Button
            variant="destructiveSoft"
            size="icon"
            accessibilityLabel="Delete goal"
            onPress={askToDelete}
          >
            <DynamicIcon {...ICONS.delete} size={20} />
          </Button>
        ) : null}
        <Button
          size="action"
          className="flex-1"
          labelClassName="font-extrabold"
          disabled={!canSave}
          onPress={save}
        >
          {editing ? "Save" : "Add goal"}
        </Button>
      </SheetActions>
    );
  }

  return (
    <Sheet
      {...sheet}
      title={
        pane === "date" ? "Target date" : editing ? "Edit goal" : "New goal"
      }
      onBack={pane === "form" ? undefined : () => setPane("form")}
      actions={actions}
      className={pane === "form" ? "gap-3.5" : "pb-1"}
    >
      {content}
    </Sheet>
  );
}
