import { useState } from "react";
import { Keyboard, View } from "react-native";

import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { clearGoalCycleAmount, setGoalCycleAmount } from "@/data";
import { formatDateRange } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import { showSnackbar } from "@/stores/snackbar.store";
import type { Goal, GoalHistoryRow, Paise } from "@/types";

import {
  cycleSheetHint,
  cycleSheetSubtitle,
  liveAmountLabel,
} from "./detail-labels";
import { goalAmount } from "./labels";

type CycleRow = Extract<GoalHistoryRow, { kind: "cycle" }>;

function amountText(paise: Paise): string {
  return formatINR(Math.max(0, paise), { symbol: false });
}

/**
 * One finished cycle's amount for one goal (canvas Goal · Cycle amount): the amount on the
 * system decimal-pad (₹0 allowed), what the cycle itself saved with "Use ₹X" to go back to
 * it, and Save amount. Other goals keep counting what the cycle saved.
 */
export function CycleAmountSheet({
  open,
  goal,
  row,
  onClose,
}: {
  open: boolean;
  goal: Pick<Goal, "id" | "name">;
  /** The cycle being changed; kept while the sheet slides away. */
  row: CycleRow | null;
  onClose: () => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const [text, setText] = useState("");
  const [paise, setPaise] = useState<Paise | null>(null);

  // Start from the amount that counts now each time the sheet opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && row) {
      setText(amountText(row.amountPaise));
      setPaise(Math.max(0, row.amountPaise));
    }
  }

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const revertToLive = () => {
    if (!row) return;
    try {
      if (row.edited) clearGoalCycleAmount(goal.id, row.cycle.startDate);
    } catch {
      showSnackbar({ message: "Couldn't change the amount", tone: "error" });
      return;
    }
    close();
  };

  const save = () => {
    if (!row || paise === null) return;
    try {
      // Saving what the cycle saved is the same as not changing it.
      if (paise === row.livePaise) {
        clearGoalCycleAmount(goal.id, row.cycle.startDate);
      } else {
        setGoalCycleAmount(goal.id, row.cycle.startDate, paise);
      }
    } catch {
      showSnackbar({ message: "Couldn't change the amount", tone: "error" });
      return;
    }
    close();
  };

  return (
    <Sheet
      {...sheet}
      title={row ? formatDateRange(row.cycle.startDate, row.cycle.endDate) : ""}
      subtitle={cycleSheetSubtitle(goal.name)}
      actions={
        <SheetActions>
          <Button
            size="action"
            className="flex-1"
            labelClassName="font-extrabold"
            disabled={paise === null}
            onPress={save}
          >
            Save amount
          </Button>
        </SheetActions>
      }
    >
      <AmountInput
        value={text}
        onChangeValue={(nextText, nextPaise) => {
          setText(nextText);
          setPaise(nextPaise);
        }}
      />
      {row ? (
        <>
          <View className="min-h-14 flex-row items-center gap-3 rounded-button border-[1.5px] border-ink bg-raised py-2 pr-2.5 pl-3.5">
            <View className="flex-1 gap-px">
              <Text className="text-xs font-bold text-muted-foreground">
                Saved that cycle
              </Text>
              <Text className="text-base font-extrabold tabular-nums">
                {goalAmount(row.livePaise)}
              </Text>
            </View>
            <Button
              variant="tertiary"
              size="sm"
              className="rounded-xl"
              labelClassName="font-extrabold"
              onPress={revertToLive}
            >
              {liveAmountLabel(row.livePaise)}
            </Button>
          </View>
          <Text className="px-1 text-xs leading-[17px] font-semibold text-muted-foreground">
            {cycleSheetHint(goal.name, row.livePaise)}
          </Text>
        </>
      ) : null}
    </Sheet>
  );
}
