import { useRouter } from "expo-router";
import { useState } from "react";

import { CycleEndSheet } from "@/components/settings/cycle-end-sheet";
import {
  cycleCountLabel,
  repeatValue,
  thisCycleLabel,
} from "@/components/settings/labels";
import {
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { useControlledSheet } from "@/components/ui/bottom-sheet";
import { Card } from "@/components/ui/card";
import {
  ListDivider,
  ListRow,
  ListSectionLabel,
} from "@/components/ui/list-row";
import { useCurrentCycle, useCycleRepeat, useCycles, useToday } from "@/data";
import { formatDayMonth } from "@/domain/dates";

/**
 * Settings → Cycle: this cycle's dates, how the next one repeats it, the way to change its
 * end date, and the way into the cycle history.
 */
export default function CycleSettings() {
  const router = useRouter();
  const today = useToday();
  const current = useCurrentCycle(today);
  const repeat = useCycleRepeat(today);
  const cycles = useCycles();
  const [endSheetOpen, setEndSheetOpen] = useState(false);
  const endSheet = useControlledSheet(endSheetOpen, () =>
    setEndSheetOpen(false),
  );

  return (
    <SettingsPage title="Cycle">
      {current ? (
        <ListSectionLabel>{thisCycleLabel(current)}</ListSectionLabel>
      ) : null}
      <Card variant="list" className="overflow-hidden py-0">
        <ListRow
          title="Change end date"
          value={current ? formatDayMonth(current.endDate) : ""}
          chevron
          onPress={current ? () => setEndSheetOpen(true) : undefined}
        />
        <ListDivider />
        <ListRow title="Repeats" value={repeat ? repeatValue(repeat) : ""} />
      </Card>
      <SettingsFootnote>
        Each new cycle repeats this one: the same calendar month, or the same
        number of days. Move this cycle&apos;s end to change the range.
      </SettingsFootnote>

      <Card variant="list" className="mt-2 overflow-hidden py-0">
        <ListRow
          title="Cycle history"
          value={cycleCountLabel(cycles.length)}
          chevron
          onPress={() => router.navigate("/cycles")}
        />
      </Card>

      {current ? (
        <CycleEndSheet
          sheet={endSheet}
          current={current}
          today={today}
          onClose={() => setEndSheetOpen(false)}
        />
      ) : null}
    </SettingsPage>
  );
}
