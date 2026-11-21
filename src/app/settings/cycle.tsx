import { useRouter } from "expo-router";

import {
  cycleCountLabel,
  repeatValue,
  thisCycleLabel,
} from "@/components/settings/labels";
import {
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListRow, ListSectionLabel } from "@/components/ui/list-row";
import { useCurrentCycle, useCycleRepeat, useCycles, useToday } from "@/data";

/**
 * Settings → Cycle: this cycle's dates, how the next one repeats it, and the way into the
 * cycle history.
 */
export default function CycleSettings() {
  const router = useRouter();
  const today = useToday();
  const current = useCurrentCycle(today);
  const repeat = useCycleRepeat(today);
  const cycles = useCycles();

  return (
    <SettingsPage title="Cycle">
      {current ? (
        <ListSectionLabel>{thisCycleLabel(current)}</ListSectionLabel>
      ) : null}
      <Card variant="list" className="overflow-hidden py-0">
        <ListRow
          title="Repeats"
          value={repeat ? repeatValue(repeat) : ""}
        />
      </Card>
      <SettingsFootnote>
        Each new cycle repeats this one: the same calendar month, or the same
        number of days.
      </SettingsFootnote>

      <Card variant="list" className="mt-2 overflow-hidden py-0">
        <ListRow
          title="Cycle history"
          value={cycleCountLabel(cycles.length)}
          chevron
          onPress={() => router.push("/cycles")}
        />
      </Card>
    </SettingsPage>
  );
}
