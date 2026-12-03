import { useState } from "react";
import { Keyboard } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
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
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-input";
import {
  addGoalEntry,
  deleteGoalEntry,
  updateGoalEntry,
  useCycles,
  useToday,
} from "@/data";
import { compareDates, formatEntryDate } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type {
  CalendarDate,
  Goal,
  GoalEntry,
  GoalMoneyKind,
  Paise,
} from "@/types";

import {
  DELETE_ENTRY_TITLE,
  deleteEntryDescription,
  maxWithdrawalPaise,
  MONEY_NOTE_PLACEHOLDER,
  moneySheetSubtitle,
  moneySheetTitle,
  withdrawalLimitMessage,
} from "./detail-labels";

type MoneyForm = {
  kind: GoalMoneyKind;
  amountText: string;
  amountPaise: Paise | null;
  date: CalendarDate;
  note: string;
};

type MoneyPane = "entry" | "date";

function startForm(
  entry: GoalEntry | null,
  kind: GoalMoneyKind,
  today: CalendarDate,
): MoneyForm {
  if (!entry) {
    return {
      kind,
      amountText: "",
      amountPaise: null,
      date: today,
      note: "",
    };
  }
  const amountPaise = Math.abs(entry.amountPaise);
  return {
    kind: entry.amountPaise < 0 ? "take" : "add",
    amountText: formatINR(amountPaise, { symbol: false }),
    amountPaise,
    date: entry.date,
    note: entry.note ?? "",
  };
}

/**
 * Add money / Take out (canvas Goal · Add money): the amount on the system decimal-pad, the
 * day and a note. Which one it is comes from the button that opened it, or from the entry's
 * sign when editing; there's no switch between them. Editing one adds Delete (asks first; no
 * Undo). A withdrawal can't be more than what's saved toward the goal.
 */
export function GoalMoneySheet({
  open,
  goal,
  savedPaise,
  entry,
  kind,
  onClose,
}: {
  open: boolean;
  goal: Pick<Goal, "id" | "name">;
  /** What's saved toward the goal now (the entry being edited included). */
  savedPaise: Paise;
  /** The entry to edit, or null to add one. */
  entry: GoalEntry | null;
  /** Add money or Take out, for a new entry; an edited one keeps its own. */
  kind: GoalMoneyKind;
  onClose: () => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const today = useToday();
  const cycles = useCycles();
  const [form, setForm] = useState<MoneyForm>(() =>
    startForm(entry, kind, today),
  );
  const [pane, setPane] = useState<MoneyPane>("entry");
  const [focusAmount, setFocusAmount] = useState(true);
  const [pickingDate, setPickingDate] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Start fresh each time the sheet opens; closing keeps the form while it slides away.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm(startForm(entry, kind, today));
      setPane("entry");
      setFocusAmount(true);
      setPickingDate(false);
      setConfirmingDelete(false);
    }
  }

  const editing = entry !== null;
  const maxTake = maxWithdrawalPaise(savedPaise, entry);
  const overLimit =
    form.kind === "take" &&
    form.amountPaise !== null &&
    form.amountPaise > maxTake;
  const canSave =
    form.amountPaise !== null && form.amountPaise > 0 && !overLimit;

  const earliestCycleStart = cycles.at(-1)?.startDate;
  const minimumDate =
    earliestCycleStart && compareDates(form.date, earliestCycleStart) < 0
      ? form.date
      : earliestCycleStart;

  const update = (changes: Partial<MoneyForm>) =>
    setForm((f) => ({ ...f, ...changes }));

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const save = () => {
    if (!canSave || form.amountPaise === null) return;
    const input = {
      amountPaise:
        form.kind === "take" ? -form.amountPaise : form.amountPaise,
      date: form.date,
      note: form.note,
    };
    try {
      if (entry) updateGoalEntry(entry.id, input);
      else addGoalEntry(goal.id, input);
    } catch {
      showSnackbar({ message: "Couldn't save this", tone: "error" });
      return;
    }
    close();
    showSnackbar({
      message: editing
        ? "Changes saved"
        : form.kind === "take"
          ? "Money taken out"
          : "Money added",
      tone: "success",
    });
  };

  const remove = () => {
    setConfirmingDelete(false);
    if (!entry) return;
    try {
      deleteGoalEntry(entry.id);
    } catch {
      showSnackbar({ message: "Couldn't delete this entry", tone: "error" });
      return;
    }
    triggerHaptic("medium");
    close();
    showSnackbar({ message: "Entry deleted", tone: "success", icon: "delete" });
  };

  const openDate = () => {
    Keyboard.dismiss();
    if (DATE_PICKER_IS_DIALOG) setPickingDate(true);
    else setPane("date");
  };

  const pickDate = (date: CalendarDate) => {
    setPickingDate(false);
    update({ date });
    if (pane === "date") {
      setFocusAmount(form.amountText === "");
      setPane("entry");
    }
  };

  let content;
  let actions;
  if (pane === "date") {
    content = (
      <DatePicker
        value={form.date}
        onChange={pickDate}
        minimumDate={minimumDate}
        maximumDate={today}
      />
    );
  } else {
    content = (
      <>
        <AmountInput
          value={form.amountText}
          autoFocus={focusAmount}
          onChangeValue={(amountText, amountPaise) =>
            update({ amountText, amountPaise })
          }
        />
        {overLimit ? (
          <Text
            accessibilityLiveRegion="polite"
            className="-mt-1.5 text-center text-[13px] font-bold text-destructive"
          >
            {withdrawalLimitMessage(maxTake)}
          </Text>
        ) : null}

        <DateField
          label={formatEntryDate(form.date, today)}
          onPress={openDate}
        />

        <TextField
          icon={ICONS.note}
          value={form.note}
          onChangeText={(note) => update({ note })}
          placeholder={MONEY_NOTE_PLACEHOLDER}
          accessibilityLabel="Note"
          returnKeyType="done"
          maxLength={120}
        />

        {pickingDate ? (
          <DatePicker
            value={form.date}
            onChange={pickDate}
            onClose={() => setPickingDate(false)}
            minimumDate={minimumDate}
            maximumDate={today}
          />
        ) : null}

        <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
          {entry ? (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{DELETE_ENTRY_TITLE}</AlertDialogTitle>
                <AlertDialogDescription>
                  {deleteEntryDescription(entry, goal.name)}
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
            accessibilityLabel="Delete entry"
            onPress={() => {
              Keyboard.dismiss();
              setConfirmingDelete(true);
            }}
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
          {editing ? "Save changes" : "Save"}
        </Button>
      </SheetActions>
    );
  }

  return (
    <Sheet
      {...sheet}
      title={pane === "date" ? "Date" : moneySheetTitle(form.kind, editing)}
      subtitle={
        pane === "date"
          ? undefined
          : moneySheetSubtitle(form.kind, editing, goal.name)
      }
      onBack={
        pane === "entry"
          ? undefined
          : () => {
              setFocusAmount(form.amountText === "");
              setPane("entry");
            }
      }
      actions={actions}
      className={pane !== "entry" ? "pb-1" : undefined}
    >
      {content}
    </Sheet>
  );
}
