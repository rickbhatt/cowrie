import { useState } from "react";
import { Keyboard, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { periodLabel } from "@/components/ledgers/labels";
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/chip";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import {
  setCycleBudget,
  setDefaultBudget,
  useDefaultBudget,
  useLedgerView,
} from "@/data";
import { budgetStatus } from "@/domain/analytics";
import { formatINR } from "@/domain/money";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { BudgetTarget, Paise } from "@/types";

import {
  budgetHelper,
  budgetSaveLabel,
  budgetSavedMessage,
  budgetSheetBadge,
} from "./labels";

type BudgetForm = {
  amountText: string;
  amountPaise: Paise | null;
  /** "Use as default for future cycles". */
  asDefault: boolean;
  /** The budget when the sheet opened, so the action keeps its label while it slides away. */
  savedPaise: Paise | null;
};

function amountText(paise: Paise | null): string {
  return paise === null ? "" : formatINR(paise, { symbol: false });
}

function startForm(
  target: BudgetTarget,
  defaultPaise: Paise | null,
): BudgetForm {
  const savedPaise =
    target.kind === "cycle" ? target.overview.cycle.budgetPaise : defaultPaise;
  // A cycle without a budget starts from the default, one tap from saving it.
  const amountPaise = savedPaise ?? defaultPaise;
  return {
    amountText: amountText(amountPaise),
    amountPaise,
    // On when this amount already is the default, or there's no default yet.
    asDefault: defaultPaise === null || defaultPaise === amountPaise,
    savedPaise,
  };
}

/**
 * Set budget (canvas SetBudget). The amount on the system decimal-pad; for a cycle, a pill
 * with what's spent and where it stands against the typed budget, and "Use as default for
 * future cycles"; then the note that a budget only warns. Clearing the amount removes the
 * budget. Finished cycles keep an editable budget. With Cycles off there's no default.
 *
 * Mounted by the screen that opens it (Home, Manage › Income & budget), so it closes back
 * to that screen.
 */
export function BudgetSheet({
  open,
  target,
  onClose,
}: {
  open: boolean;
  target: BudgetTarget;
  onClose: () => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const { period, tracksIncome } = useLedgerView();
  // The default is for new cycles, so a period (Cycles off) neither starts from it nor sets it.
  const usesDefault = target.kind === "default" || period === "cycles";
  const savedDefault = useDefaultBudget();
  const defaultPaise = usesDefault ? savedDefault : null;
  const [form, setForm] = useState<BudgetForm>(() =>
    startForm(target, defaultPaise),
  );

  // Start fresh each time the sheet opens; closing keeps the form while it slides away.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setForm(startForm(target, defaultPaise));
  }

  const cycle = target.kind === "cycle" ? target.overview : null;
  const actionLabel = budgetSaveLabel(form.amountPaise, form.savedPaise);

  const save = () => {
    if (actionLabel === null) return;
    const amount = form.amountPaise;
    const changesBudget = amount !== form.savedPaise;
    const changesDefault =
      target.kind === "cycle" &&
      usesDefault &&
      form.asDefault &&
      amount !== defaultPaise;
    try {
      if (cycle && changesBudget) setCycleBudget(cycle.cycle.id, amount);
      if (!cycle && changesBudget) setDefaultBudget(amount);
      if (changesDefault) setDefaultBudget(amount);
    } catch {
      showSnackbar({ message: "Couldn't save the budget", tone: "error" });
      return;
    }
    Keyboard.dismiss();
    onClose();
    if (changesBudget || changesDefault) {
      showSnackbar({ message: budgetSavedMessage(amount), tone: "success" });
    }
  };

  const badge = cycle
    ? budgetSheetBadge(
        budgetStatus(
          form.amountPaise,
          cycle.summary.spentPaise,
          cycle.summary.projection,
        ),
        cycle.summary.spentPaise,
      )
    : null;

  return (
    <Sheet
      {...sheet}
      title={cycle ? "Budget" : "Default budget"}
      subtitle={cycle ? periodLabel(cycle.cycle) : "For new cycles"}
      actions={
        <SheetActions>
          <Button
            size="action"
            className="flex-1"
            labelClassName="font-extrabold"
            disabled={actionLabel === null}
            onPress={save}
          >
            {actionLabel ?? "Save budget"}
          </Button>
        </SheetActions>
      }
    >
      <AmountInput
        value={form.amountText}
        accessibilityLabel="Budget amount"
        onChangeValue={(text, paise) =>
          setForm((f) => ({ ...f, amountText: text, amountPaise: paise }))
        }
        onSubmitEditing={save}
      />
      {badge ? (
        <Badge tone={badge.tone} className="self-center">
          {badge.label}
        </Badge>
      ) : null}

      {cycle && usesDefault ? (
        <View className="flex-row items-center gap-3 px-0.5 py-1">
          <Text className="flex-1 text-[15px] font-bold">
            Use as default for future cycles
          </Text>
          <Switch
            checked={form.asDefault}
            onCheckedChange={(asDefault) =>
              setForm((f) => ({ ...f, asDefault }))
            }
            accessibilityLabel="Use as default for future cycles"
          />
        </View>
      ) : null}

      <View className="flex-row gap-2.5 rounded-[14px] bg-muted px-3 py-2.5">
        <DynamicIcon
          {...ICONS.info}
          size={16}
          className="mt-0.5 text-muted-foreground"
        />
        <Text className="flex-1 text-xs leading-[17px] font-semibold text-muted-foreground">
          {budgetHelper(tracksIncome)}
        </Text>
      </View>
    </Sheet>
  );
}
