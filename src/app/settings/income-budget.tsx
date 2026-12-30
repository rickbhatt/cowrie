import { useRouter } from "expo-router";
import { useState } from "react";

import { BudgetSheet } from "@/components/budget/budget-sheet";
import { money } from "@/components/home/labels";
import {
  budgetValue,
  incomeBudgetTitle,
  thisCycleLabel,
} from "@/components/settings/labels";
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
import {
  useCycleIncomes,
  useCycleOverview,
  useDefaultBudget,
  useLedgerView,
  useToday,
} from "@/data";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { BudgetTarget } from "@/types";

/**
 * Manage → Income & budget: this cycle's income and budget, and the budget new cycles
 * start with. Only what the active ledger tracks shows.
 */
export default function IncomeBudgetSettings() {
  const router = useRouter();
  const today = useToday();
  const thisCycle = useCycleIncomes(null, today);
  const defaultBudget = useDefaultBudget();
  const view = useLedgerView();
  const { tracksIncome, tracksBudget } = view;
  const usesCycles = view.period === "cycles";
  const overview = useCycleOverview(null, today);
  const selectCycle = useSelectedCycleStore((s) => s.select);
  const [budgetOpen, setBudgetOpen] = useState(false);
  /** Which budget the sheet sets; kept while it slides away. */
  const [budgetKind, setBudgetKind] = useState<BudgetTarget["kind"]>("cycle");
  const budgetTarget: BudgetTarget | null =
    budgetKind === "default"
      ? { kind: "default" }
      : overview
        ? { kind: "cycle", overview }
        : null;

  const openBudget = (kind: BudgetTarget["kind"]) => {
    setBudgetKind(kind);
    setBudgetOpen(true);
  };

  const openIncome = () => {
    selectCycle(null);
    router.navigate("/income");
  };

  return (
    <SettingsPage title={incomeBudgetTitle(view) ?? "Income & budget"}>
      {thisCycle ? (
        <>
          <ListSectionLabel>
            {thisCycleLabel(thisCycle.cycle, usesCycles)}
          </ListSectionLabel>
          <Card variant="list" className="overflow-hidden py-0">
            {tracksIncome ? (
              <ListRow
                title="Income"
                value={money(thisCycle.totalPaise)}
                chevron
                onPress={openIncome}
              />
            ) : null}
            {tracksIncome && tracksBudget ? <ListDivider /> : null}
            {tracksBudget ? (
              <ListRow
                title="Budget"
                value={budgetValue(thisCycle.cycle.budgetPaise)}
                chevron
                onPress={overview ? () => openBudget("cycle") : undefined}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      {tracksBudget && usesCycles ? (
        <>
          <ListSectionLabel className="pt-2">New cycles</ListSectionLabel>
          <Card variant="list" className="overflow-hidden py-0">
            <ListRow
              title="Default budget"
              value={budgetValue(defaultBudget)}
              chevron
              onPress={() => openBudget("default")}
            />
          </Card>
          <SettingsFootnote>
            Each new cycle starts with this budget. A budget only warns you; it
            never changes your analysis.
          </SettingsFootnote>
        </>
      ) : null}

      {budgetTarget && tracksBudget ? (
        <BudgetSheet
          open={budgetOpen}
          target={budgetTarget}
          onClose={() => setBudgetOpen(false)}
        />
      ) : null}
    </SettingsPage>
  );
}
