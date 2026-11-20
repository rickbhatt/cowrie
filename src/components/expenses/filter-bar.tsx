import { ScrollView } from "react-native";

import { FilterChip } from "@/components/ui/chip";
import type { ExpenseFilters } from "@/domain/expense-list";
import { hasAmountFilter } from "@/domain/expense-list";
import {
  useExpenseFiltersStore,
  type ExpenseFilterSheet,
} from "@/stores/expense-filters.store";

import { amountChipLabel, categoryChipLabel, paymentChipLabel } from "./labels";

/**
 * The Category / Payment / Amount chips under the search. Each opens its sheet; an active
 * chip names what it's set to and has a ✕ that clears it. Scrolls sideways to the screen
 * edges when the labels get long.
 */
export function ExpenseFilterBar({
  filters,
  categoryNames,
}: {
  filters: ExpenseFilters;
  /** Names of the chosen categories, in display order. */
  categoryNames: readonly string[];
}) {
  const openSheet = useExpenseFiltersStore((s) => s.openSheet);
  const clear = useExpenseFiltersStore((s) => s.clear);

  const chips: {
    sheet: ExpenseFilterSheet;
    name: string;
    label: string;
    active: boolean;
  }[] = [
    {
      sheet: "category",
      name: "Category",
      label: categoryChipLabel(categoryNames),
      active: filters.categoryIds.length > 0,
    },
    {
      sheet: "payment",
      name: "Payment",
      label: paymentChipLabel(filters.paymentMethods),
      active: filters.paymentMethods.length > 0,
    },
    {
      sheet: "amount",
      name: "Amount",
      label: amountChipLabel(filters.minPaise, filters.maxPaise),
      active: hasAmountFilter(filters),
    },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -20, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
    >
      {chips.map((chip) => (
        <FilterChip
          key={chip.sheet}
          label={chip.label}
          active={chip.active}
          accessibilityLabel={
            chip.active ? `${chip.name} filter: ${chip.label}` : chip.name
          }
          onPress={() => openSheet(chip.sheet)}
          onClear={() => clear(chip.sheet)}
        />
      ))}
    </ScrollView>
  );
}
