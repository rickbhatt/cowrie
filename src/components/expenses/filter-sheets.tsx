import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";

import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { CategoryChip, SelectChip } from "@/components/ui/chip";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@/domain/entries";
import { hasAmountFilter } from "@/domain/expense-list";
import {
  formatAmountInput,
  formatINR,
  parseRupees,
  RUPEE,
  type Paise,
} from "@/domain/money";
import {
  useExpenseFiltersStore,
  type ExpenseFilterSheet,
} from "@/stores/expense-filters.store";

import { showResultsLabel } from "./labels";

/** A category the Category filter offers. */
export type FilterCategory = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

const TITLES: Record<ExpenseFilterSheet, string> = {
  category: "Category",
  payment: "Payment method",
  amount: "Amount",
};

/**
 * One filter's sheet: its choices, then Clear and "Show 23 expenses". Choices apply as
 * they're made, so the count is always the list's.
 */
function FilterSheet({
  sheet,
  subtitle,
  canClear,
  resultCount,
  children,
}: {
  sheet: ExpenseFilterSheet;
  subtitle?: string;
  canClear: boolean;
  resultCount: number;
  children: ReactNode;
}) {
  const isOpen = useExpenseFiltersStore((s) => s.sheet === sheet);
  const closeSheet = useExpenseFiltersStore((s) => s.closeSheet);
  const clear = useExpenseFiltersStore((s) => s.clear);
  const onUserClose = useCallback(() => {
    // Only if the store still names this sheet (not when another one has opened).
    const store = useExpenseFiltersStore.getState();
    if (store.sheet === sheet) store.closeSheet();
  }, [sheet]);
  const sheetProps = useControlledSheet(isOpen, onUserClose);

  return (
    <Sheet
      {...sheetProps}
      title={TITLES[sheet]}
      subtitle={subtitle}
      actions={
        <SheetActions>
          <Button
            variant="neutral"
            size="action"
            className="flex-1"
            disabled={!canClear}
            onPress={() => clear(sheet)}
          >
            Clear
          </Button>
          <Button size="action" className="flex-[2]" onPress={closeSheet}>
            {showResultsLabel(resultCount)}
          </Button>
        </SheetActions>
      }
    >
      {children}
    </Sheet>
  );
}

function CategoryFilterSheet({
  categories,
  resultCount,
}: {
  categories: readonly FilterCategory[];
  resultCount: number;
}) {
  const selected = useExpenseFiltersStore((s) => s.filters.categoryIds);
  const toggle = useExpenseFiltersStore((s) => s.toggleCategory);
  return (
    <FilterSheet
      sheet="category"
      subtitle="Show expenses in any of these"
      canClear={selected.length > 0}
      resultCount={resultCount}
    >
      <View
        accessibilityLabel="Categories"
        className="flex-row flex-wrap gap-2 pb-1"
      >
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            label={category.name}
            color={category.color}
            icon={category.icon}
            selected={selected.includes(category.id)}
            multiple
            onPress={() => toggle(category.id)}
          />
        ))}
      </View>
    </FilterSheet>
  );
}

function PaymentFilterSheet({ resultCount }: { resultCount: number }) {
  const selected = useExpenseFiltersStore((s) => s.filters.paymentMethods);
  const toggle = useExpenseFiltersStore((s) => s.togglePaymentMethod);
  return (
    <FilterSheet
      sheet="payment"
      subtitle="Show expenses paid with any of these"
      canClear={selected.length > 0}
      resultCount={resultCount}
    >
      <View
        accessibilityLabel="Payment methods"
        className="flex-row gap-2 pb-1"
      >
        {PAYMENT_METHODS.map((method) => (
          <SelectChip
            key={method}
            label={PAYMENT_METHOD_LABELS[method]}
            selected={selected.includes(method)}
            multiple
            onPress={() => toggle(method)}
            className="flex-1"
          />
        ))}
      </View>
    </FilterSheet>
  );
}

/** "Min" / "Max": a small rupee field on the system decimal-pad. */
function BoundField({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (text: string, paise: Paise | null) => void;
  autoFocus?: boolean;
}) {
  return (
    <View className="flex-1 gap-1.5">
      <Text className="px-1 text-xs font-bold text-muted-foreground">
        {label}
      </Text>
      <View className="h-12 flex-row items-center gap-1 rounded-button bg-raised px-3.5">
        <Text className="text-base font-bold text-muted-foreground">
          {RUPEE}
        </Text>
        <TextInput
          value={value}
          onChangeText={(raw) => {
            const text = formatAmountInput(raw);
            onChange(text, parseRupees(text));
          }}
          placeholder="Any"
          keyboardType="decimal-pad"
          returnKeyType="done"
          autoFocus={autoFocus}
          accessibilityLabel={`${label} amount`}
          className="h-full flex-1 text-base font-bold tabular-nums"
        />
      </View>
    </View>
  );
}

const asInput = (paise: Paise | null) =>
  paise === null ? "" : formatINR(paise, { symbol: false });

/** The fields start from the filter each time the sheet opens (it remounts). */
function AmountFields() {
  const minPaise = useExpenseFiltersStore((s) => s.filters.minPaise);
  const maxPaise = useExpenseFiltersStore((s) => s.filters.maxPaise);
  const setRange = useExpenseFiltersStore((s) => s.setAmountRange);
  const [min, setMin] = useState(() => asInput(minPaise));
  const [max, setMax] = useState(() => asInput(maxPaise));

  // Clear (from the sheet's actions) empties the filter; empty the fields with it.
  const cleared = minPaise === null && maxPaise === null;
  const [wasCleared, setWasCleared] = useState(cleared);
  if (cleared !== wasCleared) {
    setWasCleared(cleared);
    if (cleared) {
      setMin("");
      setMax("");
    }
  }

  return (
    <View className="gap-2 pb-1">
      <View className="flex-row gap-2.5">
        <BoundField
          label="Min"
          value={min}
          autoFocus
          onChange={(text, paise) => {
            setMin(text);
            setRange(paise, maxPaise);
          }}
        />
        <BoundField
          label="Max"
          value={max}
          onChange={(text, paise) => {
            setMax(text);
            setRange(minPaise, paise);
          }}
        />
      </View>
      {minPaise !== null && maxPaise !== null && minPaise > maxPaise ? (
        <Text className="px-1 text-xs font-semibold text-destructive">
          Min is more than max
        </Text>
      ) : null}
    </View>
  );
}

function AmountFilterSheet({ resultCount }: { resultCount: number }) {
  const active = useExpenseFiltersStore((s) => hasAmountFilter(s.filters));
  return (
    <FilterSheet
      sheet="amount"
      subtitle="Leave a side empty for no limit"
      canClear={active}
      resultCount={resultCount}
    >
      <AmountFields />
    </FilterSheet>
  );
}

/**
 * The Expenses filter sheets (Category, Payment method, Amount), opened from the filter
 * chips through `useExpenseFiltersStore`.
 */
export function ExpenseFilterSheets({
  categories,
  resultCount,
}: {
  /** The categories to offer, in display order. */
  categories: readonly FilterCategory[];
  /** How many expenses the search and filters leave. */
  resultCount: number;
}) {
  return (
    <>
      <CategoryFilterSheet categories={categories} resultCount={resultCount} />
      <PaymentFilterSheet resultCount={resultCount} />
      <AmountFilterSheet resultCount={resultCount} />
    </>
  );
}
