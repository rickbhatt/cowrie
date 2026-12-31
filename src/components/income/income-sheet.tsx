import { useState } from "react";
import { Keyboard } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  ADD_TO_SUBTITLE,
  addedToLedgerMessage,
  movedToLedgerMessage,
} from "@/components/ledgers/labels";
import { LedgerChip, LedgerTargets } from "@/components/ledgers/ledger-target";
import {
  defaultTarget,
  targetChoices,
} from "@/components/ledgers/target-ledger";
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { SaveButton, useSaveConfirm } from "@/components/ui/save-button";
import { TextField } from "@/components/ui/text-input";
import { useCloseWhenRemoved } from "@/components/ui/use-close-when-removed";
import {
  addIncome,
  getEarliestEntryDate,
  updateIncome,
  useActiveLedger,
  useEarliestEntryDate,
  useIncome,
  useIncomeExists,
  useLedgers,
  useToday,
} from "@/data";
import { compareDates, formatEntryDate } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import { requestDeleteIncome } from "@/stores/delete-income.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type {
  CalendarDate,
  EntryPrefill,
  Income,
  IncomeInput,
  IncomeSheetPane,
  Paise,
} from "@/types";

import { incomeSheetTitle } from "./labels";

type IncomeForm = {
  /** The ledger it goes to. */
  ledgerId: string;
  amountText: string;
  amountPaise: Paise | null;
  date: CalendarDate;
  note: string;
};

function blankForm(
  ledgerId: string,
  today: CalendarDate,
  prefill: EntryPrefill | null,
): IncomeForm {
  const amountPaise = prefill?.amountPaise ?? null;
  return {
    ledgerId,
    amountText:
      amountPaise === null ? "" : formatINR(amountPaise, { symbol: false }),
    amountPaise,
    date: prefill?.date ?? today,
    note: "",
  };
}

function formFromIncome(income: Income): IncomeForm {
  return {
    ledgerId: income.ledgerId,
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
 * With two or more ledgers the title row has the same ledger chip as the expense sheet; "Add to"
 * lists only the ledgers that track income.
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
  const activeId = useActiveLedger().id;
  const ledgers = useLedgers(today);
  const incomeLedgers = ledgers.filter((l) => l.ledger.tracksIncome);
  const editing = editId !== null;
  const exists = useIncomeExists(editId ?? undefined);
  // Not once it's saved: moving it to another ledger can delete it here, and says so itself.
  useCloseWhenRemoved(
    isOpen && editing && !exists && !saveConfirm.saved,
    "income",
    hide,
  );

  const [form, setForm] = useState<IncomeForm>(() =>
    blankForm(activeId, today, null),
  );
  const earliestDate = useEarliestEntryDate(form.ledgerId);
  const [pane, setPane] = useState<IncomeSheetPane>("entry");
  const [focusAmount, setFocusAmount] = useState(true);
  const [pickingDate, setPickingDate] = useState(false);

  // Start fresh each time the sheet opens (or opens on another income), once the income
  // being edited has loaded. Closing otherwise keeps the form while the sheet slides away.
  const session = !isOpen ? null : editId ? (income ? editId : null) : "add";
  const [shownSession, setShownSession] = useState<string | null>(null);
  if (session !== shownSession) {
    setShownSession(session);
    if (session) {
      // A prefilled date is in the active ledger's finished cycle, so it stays there.
      const ledgerId = prefill?.date
        ? activeId
        : defaultTarget(incomeLedgers, activeId);
      setForm(
        income && editId
          ? formFromIncome(income)
          : blankForm(ledgerId, today, prefill),
      );
      setPane("entry");
      setFocusAmount(true);
      setPickingDate(false);
      saveConfirm.reset();
    }
  }

  const minimumDate =
    earliestDate && compareDates(form.date, earliestDate) < 0
      ? form.date
      : earliestDate;

  const canSave = form.amountPaise !== null && form.amountPaise > 0;
  const update = (changes: Partial<IncomeForm>) =>
    setForm((f) => ({ ...f, ...changes }));

  const target = ledgers.find((l) => l.ledger.id === form.ledgerId)?.ledger;

  const pickLedger = (ledgerId: string) => {
    const earliest = getEarliestEntryDate(ledgerId);
    update({
      ledgerId,
      date: earliest && earliest > form.date ? earliest : form.date,
    });
    setFocusAmount(form.amountText === "");
    setPane("entry");
  };

  const save = () => {
    if (saveConfirm.saved) return;
    if (!canSave || form.amountPaise === null) return;
    const input: IncomeInput = {
      ledgerId: form.ledgerId,
      amountPaise: form.amountPaise,
      date: form.date,
      note: form.note,
    };
    const moved = editing && income?.ledgerId !== form.ledgerId;
    const elsewhere = target && target.id !== activeId;
    try {
      if (editId) updateIncome(editId, input);
      else addIncome(input);
    } catch {
      showSnackbar({ message: "Couldn't save this income", tone: "error" });
      return;
    }
    // The button turns into a check, then the sheet closes.
    saveConfirm.confirm(() => {
      if (useEntrySheetStore.getState().open !== "income") return;
      Keyboard.dismiss();
      // Empty the form as the sheet slides away.
      setForm(blankForm(form.ledgerId, today, null));
      hide();
      showSnackbar({
        message: editing
          ? moved && target
            ? movedToLedgerMessage(target.name)
            : "Changes saved"
          : elsewhere
            ? addedToLedgerMessage(target.name)
            : "Income added",
        tone: "success",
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
  } else if (pane === "ledger") {
    content = (
      <LedgerTargets
        ledgers={targetChoices(incomeLedgers, [
          form.ledgerId,
          income?.ledgerId,
        ])}
        value={form.ledgerId}
        onPick={pickLedger}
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

        <DateField
          label={formatEntryDate(form.date, today)}
          onPress={openDate}
        />

        <TextField
          icon={ICONS.note}
          value={form.note}
          onChangeText={(note) => update({ note })}
          placeholder="What's this? e.g. Salary, freelance payment"
          accessibilityLabel="Note"
          returnKeyType="done"
          maxLength={120}
        />

        {pickingDate && isOpen ? (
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
      subtitle={pane === "ledger" ? ADD_TO_SUBTITLE : undefined}
      headerActions={
        pane === "entry" && target && ledgers.length > 1 ? (
          <LedgerChip
            ledger={target}
            onPress={() => {
              if (saveConfirm.saved) return;
              Keyboard.dismiss();
              setPane("ledger");
            }}
          />
        ) : null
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
