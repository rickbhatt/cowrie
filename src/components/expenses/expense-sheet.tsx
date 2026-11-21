import { useRef, useState, type ComponentRef } from "react";
import { Keyboard, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { IconRow } from "@/components/category/icon-row";
import { DynamicIcon } from "@/components/dynamic-icon";
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { CategoryChip, ChipRow, SelectChip } from "@/components/ui/chip";
import { DateButton } from "@/components/ui/date-button";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { SaveButton, useSaveConfirm } from "@/components/ui/save-button";
import { Text } from "@/components/ui/text";
import { TextField, type TextInputRef } from "@/components/ui/text-input";
import {
  addCategory,
  addExpense,
  updateExpense,
  useCategories,
  useCycles,
  useExpense,
  useRecentCategoryIds,
  useToday,
  type ExpenseInput,
  type ExpenseWithCategory,
} from "@/data";
import {
  findCategoryByName,
  nextCategoryColor,
  QUICK_CATEGORY_COUNT,
  quickCategories,
} from "@/domain/categories";
import {
  compareDates,
  formatRelativeDay,
  type CalendarDate,
} from "@/domain/dates";
import {
  DEFAULT_CATEGORY_ICON,
  PAYMENT_METHOD_LABELS,
  type CategoryIcon,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/domain/entries";
import { formatINR, type Paise } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { requestDeleteExpense } from "@/stores/delete-expense.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { CATEGORY_COLOR_KEYS, ICONS } from "@/theme";

import {
  addedExpenseLabel,
  expenseSheetTitle,
  type ExpenseSheetPane,
} from "./labels";

/** What the sheet needs from a category. */
type PickerCategory = { id: string; name: string; icon: string; color: string };

type ExpenseForm = {
  amountText: string;
  amountPaise: Paise | null;
  categoryId: string | null;
  date: CalendarDate;
  paymentMethod: PaymentMethod;
  note: string;
};

/** Recent ids to read: a few spare, as some may be hidden. */
const RECENT_LOOKUP = QUICK_CATEGORY_COUNT + 6;

function blankForm(
  date: CalendarDate,
  paymentMethod: PaymentMethod = "upi",
): ExpenseForm {
  return {
    amountText: "",
    amountPaise: null,
    categoryId: null,
    date,
    paymentMethod,
    note: "",
  };
}

function toPaymentMethod(value: string): PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value)
    ? (value as PaymentMethod)
    : "upi";
}

function formFromExpense(expense: ExpenseWithCategory): ExpenseForm {
  return {
    amountText: formatINR(expense.amountPaise, { symbol: false }),
    amountPaise: expense.amountPaise,
    categoryId: expense.categoryId,
    date: expense.date,
    paymentMethod: toPaymentMethod(expense.paymentMethod),
    note: expense.note ?? "",
  };
}

/** The quick row's last chip: opens every category. */
function MoreChip({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel="More categories"
      onPressIn={() => triggerHaptic("selection")}
      onPress={onPress}
      className="h-11 shrink-0 flex-row items-center gap-1.5 rounded-icon-button bg-raised pr-3.5 pl-2.5"
    >
      <DynamicIcon
        {...ICONS.more}
        size={18}
        className="text-muted-foreground"
      />
      <Text className="text-[13px] font-bold text-muted-foreground">More</Text>
    </StyledPressableScale>
  );
}

/** The last tile of All categories: quick-creates one. */
function NewCategoryChip({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      onPressIn={() => triggerHaptic("selection")}
      onPress={onPress}
      className="h-11 flex-row items-center gap-2 rounded-icon-button border-[1.5px] border-dashed border-border-strong pr-3.5 pl-1.5"
    >
      <View className="size-8 items-center justify-center rounded-[10px] bg-brand-soft">
        <DynamicIcon {...ICONS.add} size={18} className="text-brand-strong" />
      </View>
      <Text className="text-[13px] font-bold text-brand-strong">
        New category
      </Text>
    </StyledPressableScale>
  );
}

/**
 * Add expense / Edit expense (canvas AddExpense, EditExpense). The amount field is focused on
 * the system decimal-pad; under it, the two most recently used categories and "More", the
 * date (Today) with the payment methods, and a note. Save closes the sheet; Save & add another
 * keeps it open for the next one. Editing swaps those for Delete and Save changes.
 *
 * "More" swaps the sheet to every category, ending with "New category" (name only: it gets
 * the next unused colour and a tag icon; Manage categories edits the rest). Picking returns
 * to the entry, keeping the keyboard down once an amount is in.
 *
 * Driven by `useEntrySheetStore` (`openAddExpense`, `openEditExpense`); mounted once through
 * `EntrySheets`.
 */
export function ExpenseSheet() {
  const isOpen = useEntrySheetStore((s) => s.open === "expense");
  const editId = useEntrySheetStore((s) => s.editExpenseId);
  const hide = useEntrySheetStore((s) => s.hide);
  const saveConfirm = useSaveConfirm();
  const sheet = useControlledSheet(isOpen, () => {
    saveConfirm.cancel();
    // Only clear the store if it still names this sheet (not when switching to income).
    if (useEntrySheetStore.getState().open === "expense") hide();
  });

  const today = useToday();
  const expense = useExpense(editId ?? undefined);
  const allCategories = useCategories();
  const recentIds = useRecentCategoryIds(RECENT_LOOKUP);
  const cycles = useCycles();
  const editing = editId !== null;

  const [form, setForm] = useState<ExpenseForm>(() => blankForm(today));
  const [pane, setPane] = useState<ExpenseSheetPane>("entry");
  const [focusAmount, setFocusAmount] = useState(true);
  const [pickingDate, setPickingDate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<CategoryIcon>(DEFAULT_CATEGORY_ICON);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const amountRef = useRef<TextInputRef>(null);

  // Start fresh each time the sheet opens (or opens on another expense), once the expense
  // being edited has loaded. Closing keeps the form as it was while the sheet slides away.
  const session = !isOpen ? null : editId ? (expense ? editId : null) : "add";
  const [shownSession, setShownSession] = useState<string | null>(null);
  if (session !== shownSession) {
    setShownSession(session);
    if (session) {
      setForm(expense && editId ? formFromExpense(expense) : blankForm(today));
      setPane("entry");
      setFocusAmount(true);
      setPickingDate(false);
      saveConfirm.reset();
      setNewName("");
      setNewIcon(DEFAULT_CATEGORY_ICON);
      setLastAdded(null);
    }
  }

  // Pickable: visible categories, plus the edited expense's own if it was hidden since.
  const visible: PickerCategory[] = allCategories.filter((c) => !c.isHidden);
  const current = editing ? expense?.category : undefined;
  const categories =
    current && !visible.some((c) => c.id === current.id)
      ? [...visible, current]
      : visible;
  const quick = quickCategories(categories, recentIds, form.categoryId);

  // A category picked from More takes the row's last slot, which can sit past the screen's
  // edge: once the row and that chip are laid out, scroll just far enough to show it.
  const categoryRowRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const categoryRow = useRef<{
    width: number;
    selected: { x: number; width: number } | null;
  }>({ width: 0, selected: null });
  const revealSelectedChip = () => {
    const { width, selected } = categoryRow.current;
    if (!width || !selected) return;
    // The row has 20 of padding at its end.
    const overflow = selected.x + selected.width + 20 - width;
    if (overflow > 0) {
      categoryRowRef.current?.scrollTo({ x: overflow, animated: false });
    }
  };

  const earliestCycleStart = cycles.at(-1)?.startDate;
  const minimumDate =
    earliestCycleStart && compareDates(form.date, earliestCycleStart) < 0
      ? form.date
      : earliestCycleStart;

  const canSave =
    form.amountPaise !== null &&
    form.amountPaise > 0 &&
    form.categoryId !== null;
  const update = (changes: Partial<ExpenseForm>) =>
    setForm((f) => ({ ...f, ...changes }));

  const showPane = (next: ExpenseSheetPane) => {
    if (next !== "newCategory") Keyboard.dismiss();
    if (next === "entry") setFocusAmount(form.amountText === "");
    setPane(next);
  };

  const pickCategory = (id: string) => {
    update({ categoryId: id });
    if (pane !== "entry") {
      setFocusAmount(form.amountText === "");
      setPane("entry");
    }
  };

  // The colour a new category gets (the first one no category uses yet); the icon row shows it.
  const newColor = nextCategoryColor(allCategories, CATEGORY_COLOR_KEYS);

  const createCategory = () => {
    const name = newName.trim();
    if (!name) return;
    const existing = findCategoryByName(categories, name);
    let id = existing?.id;
    if (!id) {
      try {
        id = addCategory({
          name,
          icon: newIcon,
          color: newColor,
        });
      } catch {
        showSnackbar({ message: "Couldn't add that category" });
        return;
      }
    }
    Keyboard.dismiss();
    setNewName("");
    setNewIcon(DEFAULT_CATEGORY_ICON);
    pickCategory(id);
  };

  const save = (another: boolean) => {
    if (saveConfirm.saved) return;
    if (!canSave || form.amountPaise === null || form.categoryId === null) {
      return;
    }
    const input: ExpenseInput = {
      amountPaise: form.amountPaise,
      date: form.date,
      categoryId: form.categoryId,
      paymentMethod: form.paymentMethod,
      note: form.note,
    };
    try {
      if (editId && expense) {
        // Send the category only when it changed: an expense may keep one deleted since.
        const { categoryId, ...rest } = input;
        updateExpense(editId, categoryId === expense.categoryId ? rest : input);
      } else {
        addExpense(input);
      }
    } catch {
      showSnackbar({ message: "Couldn't save this expense" });
      return;
    }

    if (another) {
      const name = categories.find((c) => c.id === input.categoryId)?.name;
      setLastAdded(addedExpenseLabel(input.amountPaise, name ?? ""));
      setForm(blankForm(form.date, form.paymentMethod));
      amountRef.current?.focus();
      return;
    }
    // The button turns into a check, then the sheet closes.
    saveConfirm.confirm(() => {
      if (useEntrySheetStore.getState().open !== "expense") return;
      Keyboard.dismiss();
      hide();
      showSnackbar({
        message: editing ? "Changes saved" : "Expense added",
        icon: "check",
      });
    });
  };

  const confirmDelete = () => {
    if (saveConfirm.saved) return;
    if (!editId || !expense) return;
    Keyboard.dismiss();
    requestDeleteExpense({ ...expense, id: editId }, hide);
  };

  const openDate = () => {
    Keyboard.dismiss();
    if (DATE_PICKER_IS_DIALOG) setPickingDate(true);
    else setPane("date");
  };

  const pickDate = (date: CalendarDate) => {
    setPickingDate(false);
    update({ date });
    if (pane === "date") showPane("entry");
  };

  let content;
  let actions;
  switch (pane) {
    case "categories":
      content = (
        <ScrollView
          style={{ maxHeight: 360, flexGrow: 0 }}
          keyboardShouldPersistTaps="always"
        >
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="All categories"
            className="flex-row flex-wrap gap-2 pb-1"
          >
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.name}
                color={category.color}
                icon={category.icon}
                selected={category.id === form.categoryId}
                onPress={() => pickCategory(category.id)}
              />
            ))}
            <NewCategoryChip onPress={() => showPane("newCategory")} />
          </View>
        </ScrollView>
      );
      break;

    case "newCategory":
      content = (
        <View className="gap-3">
          <TextField
            icon={ICONS.add}
            value={newName}
            onChangeText={setNewName}
            placeholder="Category name"
            accessibilityLabel="Category name"
            autoFocus
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={40}
            onSubmitEditing={createCategory}
          />
          <IconRow value={newIcon} color={newColor} onChange={setNewIcon} />
          <Text className="text-xs font-semibold text-muted-foreground">
            Change its colour later in Settings › Manage categories.
          </Text>
        </View>
      );
      actions = (
        <SheetActions>
          <Button
            size="action"
            className="flex-1"
            disabled={!newName.trim()}
            onPress={createCategory}
          >
            Add category
          </Button>
        </SheetActions>
      );
      break;

    case "date":
      content = (
        <DatePicker
          value={form.date}
          onChange={pickDate}
          minimumDate={minimumDate}
          maximumDate={today}
        />
      );
      break;

    default:
      content = (
        <>
          <AmountInput
            ref={amountRef}
            value={form.amountText}
            autoFocus={focusAmount}
            onChangeValue={(amountText, amountPaise) =>
              update({ amountText, amountPaise })
            }
          />

          {/* Scrolls sideways like the canvas row, so names show in full on narrow screens. */}
          <ChipRow
            ref={categoryRowRef}
            accessibilityLabel="Category"
            onLayout={(e) => {
              categoryRow.current.width = e.nativeEvent.layout.width;
              revealSelectedChip();
            }}
          >
            {quick.map((category) => {
              const selected = category.id === form.categoryId;
              return (
                <View
                  key={category.id}
                  onLayout={
                    selected
                      ? (e) => {
                          categoryRow.current.selected = e.nativeEvent.layout;
                          revealSelectedChip();
                        }
                      : undefined
                  }
                >
                  <CategoryChip
                    label={category.name}
                    color={category.color}
                    icon={category.icon}
                    selected={selected}
                    onPress={() => pickCategory(category.id)}
                    className="max-w-[180px]"
                  />
                </View>
              );
            })}
            <MoreChip onPress={() => showPane("categories")} />
          </ChipRow>

          <View className="flex-row items-center gap-1.5">
            <DateButton
              label={formatRelativeDay(form.date, today)}
              onPress={openDate}
            />
            <View className="mx-0.5 h-[22px] w-px bg-border" />
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Payment method"
              className="flex-1 flex-row gap-1.5"
            >
              {PAYMENT_METHODS.map((method) => (
                <SelectChip
                  key={method}
                  label={PAYMENT_METHOD_LABELS[method]}
                  selected={form.paymentMethod === method}
                  onPress={() => update({ paymentMethod: method })}
                  className="flex-1 px-0"
                />
              ))}
            </View>
          </View>

          <TextField
            value={form.note}
            onChangeText={(note) => update({ note })}
            placeholder="Add a note (optional)"
            accessibilityLabel="Note"
            returnKeyType="done"
            maxLength={120}
          />

          {pickingDate ? (
            <DatePicker
              value={form.date}
              onChange={pickDate}
              onClose={() => setPickingDate(false)}
              minimumDate={minimumDate}
              maximumDate={today}
            />
          ) : null}
        </>
      );
      actions = editing ? (
        <SheetActions>
          <Button
            variant="destructiveSoft"
            size="icon"
            accessibilityLabel="Delete expense"
            onPress={confirmDelete}
          >
            <DynamicIcon {...ICONS.delete} size={20} />
          </Button>
          <SaveButton
            saved={saveConfirm.saved}
            size="action"
            className="flex-1"
            disabled={!canSave}
            onPress={() => save(false)}
          >
            Save changes
          </SaveButton>
        </SheetActions>
      ) : (
        <SheetActions>
          <Button
            variant="tonal"
            size="action"
            className="flex-1"
            disabled={!canSave}
            onPress={() => save(true)}
          >
            Save & add another
          </Button>
          <SaveButton
            saved={saveConfirm.saved}
            size="action"
            className="flex-1"
            disabled={!canSave}
            onPress={() => save(false)}
          >
            Save
          </SaveButton>
        </SheetActions>
      );
  }

  return (
    <Sheet
      {...sheet}
      title={expenseSheetTitle(pane, editing)}
      subtitle={pane === "entry" ? (lastAdded ?? undefined) : undefined}
      onBack={
        pane === "entry"
          ? undefined
          : () => showPane(pane === "newCategory" ? "categories" : "entry")
      }
      actions={actions}
      className={cn(pane !== "entry" && "pb-1")}
    >
      {content}
    </Sheet>
  );
}
