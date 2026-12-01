import { useCallback, useEffect, useState, type ReactNode } from "react";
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
} from "@/domain/money";
import { useExpenseFiltersStore } from "@/stores/expense-filters.store";
import type { ExpenseFilterSheet, FilterCategory, Paise } from "@/types";

import { showResultsLabel } from "./labels";

const TITLES: Record<ExpenseFilterSheet, string> = {
  category: "Category",
  payment: "Payment method",
  amount: "Amount",
};

/**
 * One filter's sheet: its choices, then Clear and "Show 23 expenses". Choices go into the
 * store's draft, and the list only changes when "Show …" applies them; the count is what
 * the draft would show. Closing the sheet any other way drops the draft.
 */
function FilterSheet({
  sheet,
  subtitle,
  canClear,
  canApply = true,
  resultCount,
  children,
}: {
  sheet: ExpenseFilterSheet;
  subtitle?: string;
  canClear: boolean;
  /** False keeps "Show …" disabled (e.g. min is more than max). */
  canApply?: boolean;
  resultCount: number;
  children: ReactNode;
}) {
  const isOpen = useExpenseFiltersStore((s) => s.sheet === sheet);
  const apply = useExpenseFiltersStore((s) => s.apply);
  const clearDraft = useExpenseFiltersStore((s) => s.clearDraft);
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
            className="flex-[2]"
            disabled={!canClear}
            onPress={() => clearDraft(sheet)}
          >
            Clear
          </Button>
          <Button
            size="action"
            className="flex-[5]"
            disabled={!canApply}
            onPress={apply}
          >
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
  const selected = useExpenseFiltersStore((s) => s.draft.categoryIds);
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
        className="flex-row flex-wrap gap-2.5 pb-1"
      >
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            label={category.name}
            color={category.color}
            icon={category.icon}
            selected={selected.includes(category.id)}
            multiple
            idleSurface="raised"
            onPress={() => toggle(category.id)}
          />
        ))}
      </View>
    </FilterSheet>
  );
}

function PaymentFilterSheet({ resultCount }: { resultCount: number }) {
  const selected = useExpenseFiltersStore((s) => s.draft.paymentMethods);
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
      <View className="h-[52px] flex-row items-center gap-1 rounded-button border-[1.5px] border-ink bg-raised px-4">
        <Text className="text-base font-bold text-muted-foreground">
          {RUPEE}
        </Text>
        <TextInput
          value={value}
          format={formatAmountInput}
          onChangeText={(text) => onChange(text, parseRupees(text))}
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

/** How long typing has to pause before "Min is more than max" shows. */
const RANGE_ERROR_DELAY_MS = 650;

const asInput = (paise: Paise | null) =>
  paise === null ? "" : formatINR(paise, { symbol: false });

/** The fields start from the filter each time the sheet opens (it remounts). */
function AmountFields() {
  const minPaise = useExpenseFiltersStore((s) => s.draft.minPaise);
  const maxPaise = useExpenseFiltersStore((s) => s.draft.maxPaise);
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

  // "Min is more than max" waits for a pause in typing, so the sheet doesn't jump while a
  // number is half typed (e.g. max "1" on the way to "1,000"). It goes as soon as it's fixed.
  const invalid = minPaise !== null && maxPaise !== null && minPaise > maxPaise;
  const [errorShown, setErrorShown] = useState(false);
  if (!invalid && errorShown) setErrorShown(false);
  useEffect(() => {
    if (!invalid) return;
    const timer = setTimeout(() => setErrorShown(true), RANGE_ERROR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [invalid, minPaise, maxPaise]);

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
      {invalid && errorShown ? (
        <Text className="px-1 text-xs font-semibold text-destructive">
          Min is more than max
        </Text>
      ) : null}
    </View>
  );
}

function AmountFilterSheet({ resultCount }: { resultCount: number }) {
  const active = useExpenseFiltersStore((s) => hasAmountFilter(s.draft));
  const valid = useExpenseFiltersStore(
    ({ draft: { minPaise, maxPaise } }) =>
      minPaise === null || maxPaise === null || minPaise <= maxPaise,
  );
  return (
    <FilterSheet
      sheet="amount"
      subtitle="Leave a side empty for no limit"
      canClear={active}
      canApply={valid}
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
  /** How many expenses the search and the draft filters would leave. */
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
