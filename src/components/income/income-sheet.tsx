import { useState } from "react";
import { Keyboard, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { DateButton } from "@/components/ui/date-button";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { SaveButton, useSaveConfirm } from "@/components/ui/save-button";
import { TextField } from "@/components/ui/text-input";
import {
  addIncome,
  updateIncome,
  useCycles,
  useIncome,
  useToday,
  type Income,
  type IncomeInput,
} from "@/data";
import {
  compareDates,
  formatRelativeDay,
  type CalendarDate,
} from "@/domain/dates";
import { formatINR, type Paise } from "@/domain/money";
import { requestDeleteIncome } from "@/stores/delete-income.store";
import {
  useEntrySheetStore,
  type EntryPrefill,
} from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

import { incomeSheetTitle, type IncomeSheetPane } from "./labels";

type IncomeForm = {
  amountText: string;
  amountPaise: Paise | null;
  date: CalendarDate;
  note: string;
};

function blankForm(
  today: CalendarDate,
  prefill: EntryPrefill | null,
): IncomeForm {
  const amountPaise = prefill?.amountPaise ?? null;
  return {
    amountText:
      amountPaise === null ? "" : formatINR(amountPaise, { symbol: false }),
    amountPaise,
    date: prefill?.date ?? today,
    note: "",
  };
}

function formFromIncome(income: Income): IncomeForm {
  return {
    amountText: formatINR(income.amountPaise, { symbol: false }),
    amountPaise: income.amountPaise,
    date: income.date,
    note: income.note ?? "",
  };
}

/**
 * Add income / Edit income (canvas AddIncome, without the Salary/Additional toggle: income has
 * no type). The amount is focused on the system decimal-pad; under it the date and a note that
 * says what the income is. Save income closes the sheet; editing swaps it for Delete and Save
 * changes. Opens pre-filled from `openAddIncome({ amountPaise, date })` (Home's income prompt,
 * the Income list of a finished cycle).
 *
 * Driven by `useEntrySheetStore` (`openAddIncome`, `openEditIncome`); mounted once through
 * `EntrySheets`.
 */
export function IncomeSheet() {
  const isOpen = useEntrySheetStore((s) => s.open === "income");
  const editId = useEntrySheetStore((s) => s.editIncomeId);
  const prefill = useEntrySheetStore((s) => s.prefill);
  const hide = useEntrySheetStore((s) => s.hide);
  const saveConfirm = useSaveConfirm();
  const sheet = useControlledSheet(isOpen, () => {
    saveConfirm.cancel();
    // Only clear the store if it still names this sheet (not when switching to expense).
    if (useEntrySheetStore.getState().open === "income") hide();
  });

  const today = useToday();
  const income = useIncome(editId ?? undefined);
  const cycles = useCycles();
  const editing = editId !== null;

  const [form, setForm] = useState<IncomeForm>(() => blankForm(today, null));
  const [pane, setPane] = useState<IncomeSheetPane>("entry");
  const [focusAmount, setFocusAmount] = useState(true);
  const [pickingDate, setPickingDate] = useState(false);

  // Start fresh each time the sheet opens (or opens on another income), once the income
  // being edited has loaded. Closing keeps the form as it was while the sheet slides away.
  const session = !isOpen ? null : editId ? (income ? editId : null) : "add";
  const [shownSession, setShownSession] = useState<string | null>(null);
  if (session !== shownSession) {
    setShownSession(session);
    if (session) {
      setForm(
        income && editId ? formFromIncome(income) : blankForm(today, prefill),
      );
      setPane("entry");
      setFocusAmount(true);
      setPickingDate(false);
      saveConfirm.reset();
    }
  }

  const earliestCycleStart = cycles.at(-1)?.startDate;
  const minimumDate =
    earliestCycleStart && compareDates(form.date, earliestCycleStart) < 0
      ? form.date
      : earliestCycleStart;

  const canSave = form.amountPaise !== null && form.amountPaise > 0;
  const update = (changes: Partial<IncomeForm>) =>
    setForm((f) => ({ ...f, ...changes }));

  const save = () => {
    if (saveConfirm.saved) return;
    if (!canSave || form.amountPaise === null) return;
    const input: IncomeInput = {
      amountPaise: form.amountPaise,
      date: form.date,
      note: form.note,
    };
    try {
      if (editId) updateIncome(editId, input);
      else addIncome(input);
    } catch {
      showSnackbar({ message: "Couldn't save this income" });
      return;
    }
    // The button turns into a check, then the sheet closes.
    saveConfirm.confirm(() => {
      if (useEntrySheetStore.getState().open !== "income") return;
      Keyboard.dismiss();
      hide();
      showSnackbar({
        message: editing ? "Changes saved" : "Income added",
        icon: "check",
      });
    });
  };

  const confirmDelete = () => {
    if (saveConfirm.saved) return;
    if (!editId || !income) return;
    Keyboard.dismiss();
    requestDeleteIncome(income, hide);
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

        <View className="flex-row">
          <DateButton
            label={formatRelativeDay(form.date, today)}
            onPress={openDate}
            className="h-11 rounded-icon-button px-3"
          />
        </View>

        <TextField
          icon={ICONS.note}
          value={form.note}
          onChangeText={(note) => update({ note })}
          placeholder="What's this? e.g. Salary, freelance payment"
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
      </>
    );
    actions = editing ? (
      <SheetActions>
        <Button
          variant="destructiveSoft"
          size="icon"
          accessibilityLabel="Delete income"
          onPress={confirmDelete}
        >
          <DynamicIcon {...ICONS.delete} size={20} />
        </Button>
        <SaveButton
          saved={saveConfirm.saved}
          size="action"
          className="flex-1"
          disabled={!canSave}
          onPress={save}
        >
          Save changes
        </SaveButton>
      </SheetActions>
    ) : (
      <SheetActions>
        <SaveButton
          saved={saveConfirm.saved}
          size="action"
          className="flex-1"
          labelClassName="font-extrabold"
          disabled={!canSave}
          onPress={save}
        >
          Save income
        </SaveButton>
      </SheetActions>
    );
  }

  return (
    <Sheet
      {...sheet}
      title={incomeSheetTitle(pane, editing)}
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
