import { useWindowDimensions, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { LedgerTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";
import type { Ledger, LedgerOverview } from "@/types";

import { ledgerTargetCaption } from "./labels";
import { LedgerChoice } from "./ledger-choice";

/** What the title row needs besides the chip and the title: padding, close button and gaps. */
const TITLE_ROW_REST = 97;
/** "Edit expense", the widest title beside the chip; it grows with the system font size. */
const TITLE_WIDTH = 128;
/** The back button and its gap, on an edit. */
const BACK_BUTTON = 36;

/**
 * The ledger an entry goes to, in the add / edit sheet's title row (canvas AddExpenseLedger).
 * Opens "Add to". A long name is cut so the title stays on one line.
 */
export function LedgerChip({
  ledger,
  besideBack = false,
  onPress,
}: {
  ledger: Pick<Ledger, "name" | "icon" | "color">;
  /** The title row has a back button too. */
  besideBack?: boolean;
  onPress: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const free =
    width -
    TITLE_ROW_REST -
    TITLE_WIDTH * fontScale -
    (besideBack ? BACK_BUTTON : 0);
  // Even with a very large font it keeps its tile and chevron.
  const maxWidth = Math.max(72, Math.min(free, 180));
  return (
    <View style={{ maxWidth }}>
      <StyledPressableScale
        accessibilityRole="button"
        accessibilityLabel={`Ledger: ${ledger.name}. Change`}
        hitSlop={4}
        onPress={() => {
          triggerHaptic("light");
          onPress();
        }}
        className="h-9 flex-row items-center gap-1.5 rounded-chip border-[1.5px] border-ink bg-card pr-2 pl-1"
      >
        <LedgerTile color={ledger.color} icon={ledger.icon} size="chip" />
        <Text numberOfLines={1} className="shrink text-sm font-extrabold">
          {ledger.name}
        </Text>
        <DynamicIcon {...ICONS.chevronDown} size={14} />
      </StyledPressableScale>
    </View>
  );
}

/** The "Add to" step of the add / edit sheets (canvas LedgerSheetTarget): pick the ledger. */
export function LedgerTargets({
  ledgers,
  value,
  onPick,
}: {
  /** From `targetChoices`. */
  ledgers: LedgerOverview[];
  value: string;
  onPick: (ledgerId: string) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Ledgers"
      className="-mx-1 gap-1.5"
    >
      {ledgers.map((overview) => (
        <LedgerChoice
          key={overview.ledger.id}
          ledger={overview.ledger}
          members={overview.members}
          caption={ledgerTargetCaption(overview)}
          checked={overview.ledger.id === value}
          onPress={() => {
            triggerHaptic("selection");
            onPick(overview.ledger.id);
          }}
        />
      ))}
    </View>
  );
}
