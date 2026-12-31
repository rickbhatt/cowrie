import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { IconRow } from "@/components/category/icon-row";
import { DynamicIcon } from "@/components/dynamic-icon";
import {
  ADD_TO_SUBTITLE,
  addedToLedgerMessage,
  movedToLedgerMessage,
} from "@/components/ledgers/labels";
import { LedgerChip, LedgerTargets } from "@/components/ledgers/ledger-target";
import {
  defaultTarget,
  targetChoices,
} from "@/components/ledgers/target-ledger";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AmountInput } from "@/components/ui/amount-input";
import {
  Sheet,
  SheetActions,
  SheetHeaderButton,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { CategoryChip, ChipRow, SelectChip } from "@/components/ui/chip";
import { DateField } from "@/components/ui/date-field";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { SaveButton, useSaveConfirm } from "@/components/ui/save-button";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-input";
import { useCloseWhenRemoved } from "@/components/ui/use-close-when-removed";
import {
  addCategory,
  addExpense,
  getEarliestEntryDate,
  listCategories,
  moveCategoryExpenses,
  updateExpense,
  useActiveLedger,
  useCategories,
  useCategoryExpenseCount,
  useEarliestEntryDate,
  useExpense,
  useExpenseExists,
  useLedgers,
  useRecentCategoryIds,
  useToday,
} from "@/data";
import {
  findCategoryByName,
  nextCategoryColor,
  QUICK_CATEGORY_COUNT,
  quickCategories,
} from "@/domain/categories";
import {
  compareDates,
  formatEntryDate,
  formatWeekdayDayMonth,
} from "@/domain/dates";
import {
  DEFAULT_CATEGORY_ICON,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from "@/domain/entries";
import { formatINR } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { requestDeleteExpense } from "@/stores/delete-expense.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { showSnackbar } from "@/stores/snackbar.store";
import { CATEGORY_COLOR_KEYS, ICONS } from "@/theme";
import type {
  CalendarDate,
  CategoryIcon,
  ExpenseInput,
  ExpenseSheetPane,
  ExpenseWithCategory,
  Paise,
  PaymentMethod,
  TextInputRef,
} from "@/types";

import {
  addedExpenseLabel,
  expenseRowText,
  expenseSheetTitle,
  moveAllLabel,
  movedExpensesLabel,
  moveExpenseDescription,
  moveExpenseTitle,
} from "./labels";

/** What the sheet needs from a category. */
type PickerCategory = { id: string; name: string; icon: string; color: string };

type ExpenseForm = {
  /** The ledger it goes to; the categories and dates offered are this ledger's. */
  ledgerId: string;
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
  ledgerId: string,
  date: CalendarDate,
  paymentMethod: PaymentMethod = "upi",
): ExpenseForm {
  return {
    ledgerId,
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
    ledgerId: expense.ledgerId,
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
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      className="h-11 shrink-0 flex-row items-center gap-1.5 rounded-icon-button border-[1.5px] border-ink bg-raised pr-3.5 pl-2.5"
    >
      <DynamicIcon
        {...ICONS.more}
        size={18}
        className="text-muted-foreground"
      />
      <Text className="text-[15px] font-bold text-muted-foreground">More</Text>
    </StyledPressableScale>
  );
}

/** The last tile of All categories: quick-creates one. */
function NewCategoryChip({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      className="h-11 flex-row items-center gap-2 rounded-icon-button border-[1.5px] border-dashed border-border-strong pr-3.5 pl-1.5"
    >
      <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-brand-soft">
        <DynamicIcon {...ICONS.add} size={18} className="text-brand-strong" />
      </View>
      <Text className="text-[15px] font-extrabold text-brand-strong">
        New category
      </Text>
    </StyledPressableScale>
  );
}

/** The Category row's switch: moves the expense (or its category's expenses) elsewhere. */
function MoveButton({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel="Move to another category"
      hitSlop={6}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-8 items-center justify-center rounded-chip border-[1.5px] border-ink bg-card"
    >
      <DynamicIcon {...ICONS.move} size={16} />
    </StyledPressableScale>
  );
}

/**
 * An expense's details: its tile, amount and title, over its category (with the switch that
 * moves it), date and payment.
 */
function ExpenseDetail({
  expense,
  onMove,
}: {
  expense: ExpenseWithCategory;
  onMove: () => void;
}) {
  const { title } = expenseRowText(expense);
  return (
    <>
      <View className="items-center gap-1 pt-1">
        <CategoryTile
          size="lg"
          color={expense.category.color}
          icon={expense.category.icon}
          className="mb-1"
        />
        <Text className="text-[34px] font-extrabold tracking-[-1px] tabular-nums">
          {formatINR(expense.amountPaise)}
        </Text>
        <Text
          className="text-center text-[15px] font-bold text-muted-foreground"
          numberOfLines={2}
        >
          {title}
        </Text>
      </View>
      <View className="rounded-list bg-raised py-1">
        <ListRow
          title="Category"
          value={expense.category.name}
          trailing={<MoveButton onPress={onMove} />}
        />
        <ListDivider />
        <ListRow title="Date" value={formatWeekdayDayMonth(expense.date)} />
        <ListDivider />
        <ListRow
          title="Paid with"
          value={PAYMENT_METHOD_LABELS[toPaymentMethod(expense.paymentMethod)]}
        />
      </View>
    </>
  );
}

/**
 * Add expense, and an expense's details with Edit expense (canvas AddExpense, EditExpense).
 * The amount field is focused on the system decimal-pad; under it, the two most recently used
 * categories and "More", the date (Today) with the payment methods, and a note. Save closes
 * the sheet; Save & add another keeps it open for the next one.
 *
 * Opened on an expense (a row tap), it shows the details with Delete and Edit beside the close
 * button. Edit swaps in the form with Save changes; saving, or Back, returns to the details.
 * The switch on the Category row swaps in "Move to…" (every other category); picking one moves
 * the expense, or, when its category has others, asks whether to move just this one or all
 * of them (`moveCategoryExpenses`), then returns to the details. "New category" there creates
 * one and moves to it. The "Moved to …" snackbar waits until the sheet closes.
 *
 * "More" swaps the sheet to every category, ending with "New category" (name only: it gets
 * the next unused colour and a tag icon; Manage categories edits the rest). Picking returns
 * to the entry, keeping the keyboard down once an amount is in.
 *
 * With two or more ledgers the form's title row has a chip with the ledger it goes to: the
 * active one, unless that can't take an entry today. It swaps in "Add to"; picking a ledger
 * swaps the categories for that ledger's (the picked one is kept if it has one of the same
 * name). An edit that changes the ledger moves the expense there and closes the sheet.
 *
 * Driven by `useEntrySheetStore` (`openAddExpense`, `openExpenseDetail`); mounted once through
 * `EntrySheets`.
 */
export function ExpenseSheet() {
  const isOpen = useEntrySheetStore((s) => s.open === "expense");
  const editId = useEntrySheetStore((s) => s.expenseId);
  const hide = useEntrySheetStore((s) => s.hide);
  const saveConfirm = useSaveConfirm();
  const sheet = useControlledSheet(isOpen, () => {
    saveConfirm.cancel();
    // Only clear the store if it still names this sheet (not when switching to income).
    if (useEntrySheetStore.getState().open === "expense") hide();
  });

  const today = useToday();
  const expense = useExpense(editId ?? undefined);
  const activeId = useActiveLedger().id;
  const ledgers = useLedgers(today);
  const editing = editId !== null;
  const exists = useExpenseExists(editId ?? undefined);
  // Not once it's saved: moving it to another ledger can delete it here, and says so itself.
  useCloseWhenRemoved(
    isOpen && editing && !exists && !saveConfirm.saved,
    "expense",
    hide,
  );

  const [form, setForm] = useState<ExpenseForm>(() =>
    blankForm(activeId, today),
  );
  const allCategories = useCategories({ ledgerId: form.ledgerId });
  const recentIds = useRecentCategoryIds(RECENT_LOOKUP, form.ledgerId);
  const earliestDate = useEarliestEntryDate(form.ledgerId);
  const [pane, setPane] = useState<ExpenseSheetPane>("entry");
  const [focusAmount, setFocusAmount] = useState(true);
  const [pickingDate, setPickingDate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<CategoryIcon>(DEFAULT_CATEGORY_ICON);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<PickerCategory | null>(null);
  /** Where New category returns to: the entry's category row, or Move to…. */
  const [newCategoryFor, setNewCategoryFor] = useState<"entry" | "move">(
    "entry",
  );
  /** "Moved to …", held until the sheet closes (the snackbar sits under open sheets). */
  const movedMessage = useRef<string | null>(null);
  useEffect(() => {
    if (isOpen || !movedMessage.current) return;
    showSnackbar({ message: movedMessage.current, tone: "success" });
    movedMessage.current = null;
  }, [isOpen]);
  const categoryCount = useCategoryExpenseCount(expense?.categoryId);
  const amountRef = useRef<TextInputRef>(null);

  // Start fresh each time the sheet opens (or opens on another expense), once the expense
  // being edited has loaded. Closing otherwise keeps the form while the sheet slides away.
  const session = !isOpen ? null : editId ? (expense ? editId : null) : "add";
  const [shownSession, setShownSession] = useState<string | null>(null);
  if (session !== shownSession) {
    setShownSession(session);
    if (session) {
      setForm(
        expense && editId
          ? formFromExpense(expense)
          : blankForm(defaultTarget(ledgers, activeId), today),
      );
      setPane(editId ? "detail" : "entry");
      setFocusAmount(!editId);
      setPickingDate(false);
      saveConfirm.reset();
      setNewName("");
      setNewIcon(DEFAULT_CATEGORY_ICON);
      setLastAdded(null);
      setMoveTarget(null);
      setNewCategoryFor("entry");
    }
  }

  // Pickable: visible categories, plus the edited expense's own if it was hidden since.
  const visible: PickerCategory[] = allCategories.filter((c) => !c.isHidden);
  const current =
    editing && expense?.ledgerId === form.ledgerId
      ? expense.category
      : undefined;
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

  const minimumDate =
    earliestDate && compareDates(form.date, earliestDate) < 0
      ? form.date
      : earliestDate;

  const canSave =
    form.amountPaise !== null &&
    form.amountPaise > 0 &&
    form.categoryId !== null;
  const update = (changes: Partial<ExpenseForm>) =>
    setForm((f) => ({ ...f, ...changes }));

  /** From the details to the form, filled from the expense as it is now. */
  const startEdit = () => {
    if (!expense) return;
    setForm(formFromExpense(expense));
    saveConfirm.reset();
    setFocusAmount(true);
    setPane("entry");
  };

  /** Back from the form to the details, dropping unsaved changes. */
  const backToDetail = () => {
    saveConfirm.cancel();
    saveConfirm.reset();
    Keyboard.dismiss();
    setPickingDate(false);
    // The details' own steps (Move to…) offer the categories of the ledger it's in.
    if (expense) update({ ledgerId: expense.ledgerId });
    setPane("detail");
  };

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

  const target = ledgers.find((l) => l.ledger.id === form.ledgerId)?.ledger;

  /** Another ledger has its own categories and dates, so the form is fitted to it. */
  const pickLedger = (ledgerId: string) => {
    if (ledgerId !== form.ledgerId) {
      const name = categories.find((c) => c.id === form.categoryId)?.name;
      const categoryId =
        ledgerId === expense?.ledgerId
          ? expense.categoryId
          : name &&
            findCategoryByName(
              listCategories({ ledgerId, includeHidden: false }),
              name,
            )?.id;
      const earliest = getEarliestEntryDate(ledgerId);
      update({
        ledgerId,
        categoryId: categoryId || null,
        date: earliest && earliest > form.date ? earliest : form.date,
      });
      categoryRow.current.selected = null;
    }
    showPane("entry");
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
          ledgerId: form.ledgerId,
        });
      } catch {
        showSnackbar({ message: "Couldn't add that category", tone: "error" });
        return;
      }
    }
    Keyboard.dismiss();
    setNewName("");
    setNewIcon(DEFAULT_CATEGORY_ICON);
    if (newCategoryFor === "move") {
      // Cancelling the move dialog returns to the list, where the new category now shows.
      setPane(id === expense?.categoryId ? "detail" : "move");
      if (id !== expense?.categoryId)
        pickMoveTarget(
          existing ?? { id, name, icon: newIcon, color: newColor },
        );
      return;
    }
    pickCategory(id);
  };

  const save = (another: boolean) => {
    if (saveConfirm.saved) return;
    if (!canSave || form.amountPaise === null || form.categoryId === null) {
      return;
    }
    const input: ExpenseInput = {
      ledgerId: form.ledgerId,
      amountPaise: form.amountPaise,
      date: form.date,
      categoryId: form.categoryId,
      paymentMethod: form.paymentMethod,
      note: form.note,
    };
    const moved = editing && expense?.ledgerId !== form.ledgerId;
    try {
      if (editId && expense) {
        // Send the category only when it changed: an expense may keep one deleted since.
        const { categoryId, ...rest } = input;
        updateExpense(editId, categoryId === expense.categoryId ? rest : input);
      } else {
        addExpense(input);
      }
    } catch {
      showSnackbar({ message: "Couldn't save this expense", tone: "error" });
      return;
    }

    if (another) {
      const name = categories.find((c) => c.id === input.categoryId)?.name;
      setLastAdded(addedExpenseLabel(input.amountPaise, name ?? ""));
      setForm(blankForm(form.ledgerId, form.date, form.paymentMethod));
      amountRef.current?.focus();
      return;
    }
    // The button turns into a check, then the sheet closes (or, editing, shows the details).
    saveConfirm.confirm(() => {
      const { open, expenseId } = useEntrySheetStore.getState();
      if (open !== "expense") return;
      if (editing) {
        if (expenseId !== editId) return;
        if (!moved) {
          backToDetail();
          return;
        }
        // It has left the list behind the sheet, so there are no details to go back to.
        Keyboard.dismiss();
        hide();
        showSnackbar({
          message: movedToLedgerMessage(target?.name ?? "another ledger"),
          tone: "success",
        });
        return;
      }
      Keyboard.dismiss();
      // Empty the form as the sheet slides away, like Save & add another.
      setForm(blankForm(form.ledgerId, today));
      hide();
      showSnackbar({
        message:
          target && target.id !== activeId
            ? addedToLedgerMessage(target.name)
            : "Expense added",
        tone: "success",
      });
    });
  };

  const moveExpense = (target: PickerCategory, all: boolean) => {
    setMoveTarget(null);
    if (!editId || !expense) return;
    let moved = 1;
    try {
      if (all) moved = moveCategoryExpenses(expense.categoryId, target.id);
      else updateExpense(editId, { categoryId: target.id });
    } catch {
      showSnackbar({ message: "Couldn't move this expense", tone: "error" });
      return;
    }
    setPane("detail");
    movedMessage.current = movedExpensesLabel(moved, target.name);
  };

  /** A category picked in Move to…: move now, or ask first when the category has others. */
  const pickMoveTarget = (target: PickerCategory) => {
    if (categoryCount > 1) setMoveTarget(target);
    else moveExpense(target, false);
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
  let headerActions;
  switch (pane) {
    case "detail":
      content = expense ? (
        <ExpenseDetail expense={expense} onMove={() => setPane("move")} />
      ) : null;
      headerActions = (
        <>
          <SheetHeaderButton
            icon="delete"
            variant="destructive"
            accessibilityLabel="Delete expense"
            onPress={confirmDelete}
          />
          <SheetHeaderButton
            icon="edit"
            accessibilityLabel="Edit expense"
            onPress={startEdit}
          />
        </>
      );
      break;

    case "categories":
      content = (
        <ScrollView
          style={{ maxHeight: 360, flexGrow: 0 }}
          keyboardShouldPersistTaps="always"
        >
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="All categories"
            className="flex-row flex-wrap gap-2.5 pb-1"
          >
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.name}
                color={category.color}
                icon={category.icon}
                selected={category.id === form.categoryId}
                idleSurface="raised"
                onPress={() => pickCategory(category.id)}
              />
            ))}
            <NewCategoryChip
              onPress={() => {
                setNewCategoryFor("entry");
                showPane("newCategory");
              }}
            />
          </View>
        </ScrollView>
      );
      break;

    case "move":
      content = (
        <ScrollView style={{ maxHeight: 360, flexGrow: 0 }}>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Move to"
            className="flex-row flex-wrap gap-2.5 pb-1"
          >
            {visible
              .filter((category) => category.id !== expense?.categoryId)
              .map((category) => (
                <CategoryChip
                  key={category.id}
                  label={category.name}
                  color={category.color}
                  icon={category.icon}
                  selected={false}
                  idleSurface="raised"
                  onPress={() => pickMoveTarget(category)}
                />
              ))}
            <NewCategoryChip
              onPress={() => {
                setNewCategoryFor("move");
                showPane("newCategory");
              }}
            />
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
            Change its colour later in Manage › Categories.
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

    case "ledger":
      content = (
        <LedgerTargets
          ledgers={targetChoices(ledgers, [form.ledgerId, expense?.ledgerId])}
          value={form.ledgerId}
          onPick={pickLedger}
        />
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
      headerActions =
        target && ledgers.length > 1 ? (
          <LedgerChip
            ledger={target}
            besideBack={editing}
            onPress={() => {
              if (!saveConfirm.saved) showPane("ledger");
            }}
          />
        ) : null;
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

          <DateField
            label={formatEntryDate(form.date, today)}
            onPress={openDate}
          />

          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Payment method"
            className="flex-row gap-1.5"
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

          <TextField
            value={form.note}
            onChangeText={(note) => update({ note })}
            placeholder="What was it? (optional)"
            accessibilityLabel="Note"
            returnKeyType="done"
            maxLength={120}
          />

          {pickingDate && isOpen ? (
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
            variant="lilac"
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
      subtitle={
        pane === "ledger"
          ? ADD_TO_SUBTITLE
          : pane === "entry"
            ? (lastAdded ?? undefined)
            : undefined
      }
      onBack={
        pane === "detail" || (pane === "entry" && !editing)
          ? undefined
          : pane === "entry"
            ? backToDetail
            : pane === "move"
              ? () => setPane("detail")
              : pane === "newCategory"
                ? () =>
                    showPane(newCategoryFor === "move" ? "move" : "categories")
                : () => showPane("entry")
      }
      headerActions={headerActions}
      actions={actions}
      className={cn(pane !== "entry" && pane !== "detail" && "pb-1")}
    >
      {content}
      <AlertDialog
        open={moveTarget !== null && isOpen}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null);
        }}
      >
        {moveTarget && expense && isOpen ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {moveExpenseTitle(moveTarget.name)}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {moveExpenseDescription(categoryCount, expense.category.name)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col">
              <AlertDialogAction
                className="flex-none"
                onPress={() => moveExpense(moveTarget, false)}
              >
                <Text>Just this one</Text>
              </AlertDialogAction>
              <AlertDialogAction
                variant="lilac"
                className="flex-none"
                onPress={() => moveExpense(moveTarget, true)}
              >
                <Text>{moveAllLabel(categoryCount)}</Text>
              </AlertDialogAction>
              <AlertDialogCancel className="flex-none">
                <Text>Cancel</Text>
              </AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </Sheet>
  );
}
