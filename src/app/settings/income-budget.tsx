import { useRouter } from "expo-router";

import { money } from "@/components/home/labels";
import { budgetValue, thisCycleLabel } from "@/components/settings/labels";
import {
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import {
  ListDivider,
  ListRow,
  ListSectionLabel,
} from "@/components/ui/list-row";
import { useCycleIncomes, useDefaultBudget, useToday } from "@/data";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

/**
 * Settings → Income & budget: this cycle's income and budget, and the budget new cycles
 * start with.
 */
export default function IncomeBudgetSettings() {
  const router = useRouter();
  const today = useToday();
  const thisCycle = useCycleIncomes(null, today);
  const defaultBudget = useDefaultBudget();
  const selectCycle = useSelectedCycleStore((s) => s.select);

  const openIncome = () => {
    selectCycle(null);
    router.push("/income");
  };

  return (
    <SettingsPage title="Income & budget">
      {thisCycle ? (
        <>
          <ListSectionLabel>{thisCycleLabel(thisCycle.cycle)}</ListSectionLabel>
          <Card variant="list" className="overflow-hidden py-0">
            <ListRow
              title="Income"
              value={money(thisCycle.totalPaise)}
              chevron
              onPress={openIncome}
            />
            <ListDivider />
            <ListRow
              title="Budget"
              value={budgetValue(thisCycle.cycle.budgetPaise)}
              chevron
            />
          </Card>
        </>
      ) : null}

      <ListSectionLabel className="pt-2">New cycles</ListSectionLabel>
      <Card variant="list" className="overflow-hidden py-0">
        <ListRow
          title="Default budget"
          value={budgetValue(defaultBudget)}
          chevron
        />
      </Card>
      <SettingsFootnote>
        Each new cycle starts with this budget. A budget only warns you; it
        never changes your analysis.
      </SettingsFootnote>
    </SettingsPage>
  );
}
