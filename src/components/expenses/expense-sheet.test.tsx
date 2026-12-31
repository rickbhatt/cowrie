import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { PortalHost } from "@rn-primitives/portal";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { LedgerInput } from "@/types";
import {
  addCategory,
  addExpense,
  createLedger,
  deleteExpense,
  deleteLedger,
  getExpense,
  listCategories,
  listExpenses,
  setActiveLedger,
  updateCategory,
} from "@/data";
import { setupData } from "@/data/test-utils";
import { setSyncCursor } from "@/db/mutations/sync.mutations";
import { useDeleteExpenseStore } from "@/stores/delete-expense.store";
import {
  openAddExpense,
  openExpenseDetail,
  useEntrySheetStore,
} from "@/stores/entry-sheet.store";
import { shownText } from "@/lib/native-text.testing";
import { useSnackbarStore } from "@/stores/snackbar.store";

import { DeleteExpenseDialog } from "./expense-actions";
import { ExpenseSheet } from "./expense-sheet";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: () => false,
  KeyboardController: {
    isVisible: () => false,
    dismiss: () => Promise.resolve(),
  },
}));

jest.mock("pressto", () => {
  const { Pressable } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Plain = (props: Record<string, unknown>) => <Pressable {...props} />;
  return {
    PressableScale: Plain,
    PressableOpacity: Plain,
    createAnimatedPressable: () => Plain,
  };
});

jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

jest.mock("@/lib/haptics", () => ({ triggerHaptic: jest.fn() }));

// The native picker: a button that picks 10 Nov, standing in for the dialog.
jest.mock("@expo/ui/community/datetime-picker", () => {
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    DateTimePicker: ({
      onValueChange,
    }: {
      onValueChange: (event: unknown, date: Date) => void;
    }) => (
      <Pressable
        accessibilityRole="button"
        onPress={() => onValueChange({}, new Date(2026, 10, 10, 12))}
      >
        <Text>Pick 10 Nov</Text>
      </Pressable>
    ),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderSheet() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ExpenseSheet />
      <DeleteExpenseDialog />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

/** The category row's chips, in order (not the payment methods, which are radios too). */
const quickChips = () =>
  within(screen.getByLabelText("Category"))
    .getAllByRole("radio")
    .map((chip) => chip.props.accessibilityLabel as string);

beforeEach(() => {
  useEntrySheetStore.setState({ open: null, expenseId: null });
  useDeleteExpenseStore.setState({ expense: null, onDeleted: null });
  useSnackbarStore.setState({ current: null });
});

describe("ExpenseSheet: add", () => {
  it("saves amount → category → Save in three taps, and closes", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());

    expect(screen.getByText("Add expense")).toBeTruthy();
    // No history yet: the first three categories, then More.
    expect(quickChips()).toEqual(["Food & Dining", "Groceries", "Transport"]);
    expect(screen.getByText("Today · Mon, 16 Nov")).toBeTruthy();

    const save = screen.getByText("Save");
    await fireEvent.press(save);
    expect(listExpenses()).toHaveLength(0);

    await fireEvent.changeText(screen.getByLabelText("Amount"), "42050.5");
    await fireEvent.press(screen.getByLabelText("Groceries"));
    await fireEvent.press(screen.getByText("Save"));

    const [saved] = listExpenses();
    expect(saved).toMatchObject({
      amountPaise: 4_205_050,
      date: "2026-11-16",
      paymentMethod: "upi",
      note: null,
      category: { name: "Groceries" },
    });
    // The button turns into a check first, then the sheet closes.
    expect(screen.getByLabelText("Saved")).toBeTruthy();
    // A second tap while the check shows saves nothing more.
    await fireEvent.press(screen.getByLabelText("Saved"));
    expect(listExpenses()).toHaveLength(1);
    expect(useEntrySheetStore.getState().open).not.toBeNull();
    await waitFor(() => expect(useEntrySheetStore.getState().open).toBeNull());
    expect(useSnackbarStore.getState().current?.message).toBe("Expense added");
  });

  it("Save & add another keeps the sheet, date and payment, and clears the rest", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());

    await fireEvent.changeText(screen.getByLabelText("Amount"), "420");
    await fireEvent.press(screen.getByLabelText("Food & Dining"));
    await fireEvent.press(screen.getByText("Cash"));
    await fireEvent.press(screen.getByLabelText("Date: Today · Mon, 16 Nov"));
    await fireEvent.press(screen.getByText("Pick 10 Nov"));
    await fireEvent.changeText(screen.getByLabelText("Note"), " Swiggy ");
    await fireEvent.press(screen.getByText("Save & add another"));

    expect(listExpenses()).toEqual([
      expect.objectContaining({
        amountPaise: 42_000,
        date: "2026-11-10",
        paymentMethod: "cash",
        note: "Swiggy",
      }),
    ]);
    expect(useEntrySheetStore.getState().open).toBe("expense");
    expect(screen.getByText("Added ₹420 · Food & Dining")).toBeTruthy();
    // The amount is cleared: Save does nothing until a new one is typed.
    await fireEvent.press(screen.getByText("Save"));
    expect(listExpenses()).toHaveLength(1);
    expect(shownText(screen.getByLabelText("Note"))).toBe("");
    expect(screen.getByLabelText("Date: Tue, 10 Nov")).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Cash" }).props.accessibilityState,
    ).toEqual({ checked: true });
    // No category is picked for the next one.
    expect(
      screen.getByLabelText("Food & Dining").props.accessibilityState,
    ).toEqual({ checked: false });
  });

  it("shows the most recently used categories first", async () => {
    await setupData();
    const byName = new Map(listCategories().map((c) => [c.name, c.id]));
    const add = (name: string) =>
      addExpense({
        amountPaise: 10_000,
        date: "2026-11-15",
        categoryId: byName.get(name)!,
        paymentMethod: "upi",
      });
    add("Rent");
    await new Promise((r) => setTimeout(r, 2));
    add("Health");
    await renderSheet();
    await act(async () => openAddExpense());

    expect(quickChips()).toEqual(["Health", "Rent", "Food & Dining"]);
  });

  it("picks from All categories and returns to the entry", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());

    await fireEvent.press(screen.getByLabelText("More categories"));
    expect(screen.getByText("All categories")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Subscriptions"));

    expect(screen.getByText("Add expense")).toBeTruthy();
    // The pick takes the row's last slot so it stays visible.
    expect(quickChips()).toEqual([
      "Food & Dining",
      "Groceries",
      "Subscriptions",
    ]);
    expect(
      screen.getByLabelText("Subscriptions").props.accessibilityState,
    ).toEqual({ checked: true });
  });

  it("quick-creates a category with the next colour and a tag icon", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());

    await fireEvent.press(screen.getByLabelText("More categories"));
    await fireEvent.press(screen.getByText("New category"));
    expect(screen.getByText("Add category")).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText("Category name"),
      " Pets ",
    );
    await fireEvent.press(screen.getByText("Add category"));

    const pets = listCategories().find((c) => c.name === "Pets");
    // Every hue is taken once by the defaults, so the first one comes round again.
    expect(pets).toMatchObject({ icon: "misc", color: "orange" });
    expect(screen.getByText("Add expense")).toBeTruthy();
    expect(screen.getByLabelText("Pets").props.accessibilityState).toEqual({
      checked: true,
    });
  });

  it("quick-creates a category with the icon picked in the row", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());

    await fireEvent.press(screen.getByLabelText("More categories"));
    await fireEvent.press(screen.getByText("New category"));
    // Tag is picked by default and first in the row.
    expect(screen.getByLabelText("Misc").props.accessibilityState).toEqual({
      checked: true,
    });
    await fireEvent.changeText(screen.getByLabelText("Category name"), "Fuel");
    await fireEvent.press(screen.getByLabelText("Car"));
    expect(screen.getByLabelText("Car").props.accessibilityState).toEqual({
      checked: true,
    });
    await fireEvent.press(screen.getByText("Add category"));

    const fuel = listCategories().find((c) => c.name === "Fuel");
    expect(fuel).toMatchObject({ icon: "car", color: "orange" });
  });

  it("picks an existing category instead of adding a duplicate name", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddExpense());
    const before = listCategories().length;

    await fireEvent.press(screen.getByLabelText("More categories"));
    await fireEvent.press(screen.getByText("New category"));
    await fireEvent.changeText(screen.getByLabelText("Category name"), "rent");
    await fireEvent.press(screen.getByText("Add category"));

    expect(listCategories()).toHaveLength(before);
    expect(screen.getByLabelText("Rent").props.accessibilityState).toEqual({
      checked: true,
    });
  });
});

describe("ExpenseSheet: edit", () => {
  async function setupExpense() {
    await setupData();
    const categories = listCategories();
    const groceries = categories.find((c) => c.name === "Groceries")!;
    const id = addExpense({
      amountPaise: 234_000,
      date: "2026-11-14",
      categoryId: groceries.id,
      paymentMethod: "card",
      note: "Big Bazaar groceries",
    });
    return { id, groceries, categories };
  }

  /** Opens the expense's details, then its form with Edit. */
  async function openEdit(id: string) {
    await act(async () => openExpenseDetail(id));
    await fireEvent.press(screen.getByLabelText("Edit expense"));
  }

  it("opens on the expense's details", async () => {
    const { id } = await setupExpense();
    await renderSheet();
    await act(async () => openExpenseDetail(id));

    expect(screen.getByText("Expense")).toBeTruthy();
    expect(screen.getByText("₹2,340")).toBeTruthy();
    expect(screen.getByText("Big Bazaar groceries")).toBeTruthy();
    expect(screen.getByText("Groceries")).toBeTruthy();
    expect(screen.getByText("Sat, 14 Nov")).toBeTruthy();
    expect(screen.getByText("Card")).toBeTruthy();
    expect(screen.queryByLabelText("Amount")).toBeNull();
    expect(screen.queryByText("Save changes")).toBeNull();
  });

  it("edits from the details, saves, and returns to them", async () => {
    const { id } = await setupExpense();
    await renderSheet();
    await openEdit(id);

    expect(screen.getByText("Edit expense")).toBeTruthy();
    expect(shownText(screen.getByLabelText("Note"))).toBe(
      "Big Bazaar groceries",
    );
    expect(screen.getByLabelText("Date: Sat, 14 Nov")).toBeTruthy();
    expect(screen.getByLabelText("Groceries").props.accessibilityState).toEqual(
      { checked: true },
    );
    expect(screen.queryByText("Save & add another")).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Amount"), "2,500");
    await fireEvent.press(screen.getByLabelText("Food & Dining"));
    await fireEvent.press(screen.getByText("Save changes"));

    expect(getExpense(id)).toMatchObject({
      amountPaise: 250_000,
      date: "2026-11-14",
      paymentMethod: "card",
      category: { name: "Food & Dining" },
    });
    // The button turns into a check first, then the details show the change.
    expect(screen.getByLabelText("Saved")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Expense")).toBeTruthy());
    expect(screen.getByText("₹2,500")).toBeTruthy();
    expect(screen.getByText("Food & Dining")).toBeTruthy();
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "expense",
      expenseId: id,
    });
  });

  it("drops unsaved changes on Back to the details", async () => {
    const { id } = await setupExpense();
    await renderSheet();
    await openEdit(id);

    await fireEvent.changeText(screen.getByLabelText("Amount"), "9");
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(screen.getByText("Expense")).toBeTruthy();
    expect(screen.getByText("₹2,340")).toBeTruthy();
    expect(getExpense(id)?.amountPaise).toBe(234_000);

    await fireEvent.press(screen.getByLabelText("Edit expense"));
    expect(shownText(screen.getByLabelText("Amount"))).toBe("2,340");
  });

  it("keeps the loaded amount when only the note changes", async () => {
    const { id } = await setupExpense();
    await renderSheet();
    await openEdit(id);

    await fireEvent.changeText(screen.getByLabelText("Note"), "Weekly shop");
    await fireEvent.press(screen.getByText("Save changes"));
    expect(getExpense(id)).toMatchObject({
      amountPaise: 234_000,
      note: "Weekly shop",
    });
  });

  it("keeps a category hidden since, and can still save", async () => {
    const { id, groceries } = await setupExpense();
    updateCategory(groceries.id, { isHidden: true });
    await renderSheet();
    await openEdit(id);

    expect(screen.getByLabelText("Groceries").props.accessibilityState).toEqual(
      { checked: true },
    );
    await fireEvent.changeText(screen.getByLabelText("Amount"), "100");
    await fireEvent.press(screen.getByText("Save changes"));
    expect(getExpense(id)).toMatchObject({
      amountPaise: 10_000,
      categoryId: groceries.id,
    });
  });

  it("deletes from the details after confirming, then closes", async () => {
    const { id } = await setupExpense();
    await renderSheet();
    await act(async () => openExpenseDetail(id));

    await fireEvent.press(screen.getByLabelText("Delete expense"));
    expect(useDeleteExpenseStore.getState().expense?.id).toBe(id);
    expect(screen.getByText("Delete this expense?")).toBeTruthy();
    expect(getExpense(id)?.deletedAt).toBeNull();

    await fireEvent.press(screen.getByText("Delete"));
    expect(getExpense(id)?.deletedAt).not.toBeNull();
    expect(useEntrySheetStore.getState().open).toBeNull();
  });
});

const trip = (input: Partial<LedgerInput> = {}) =>
  createLedger(
    {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      startDate: "2026-11-10",
      endDate: null,
      budgetPaise: null,
      ...input,
    },
    "2026-11-16",
  );

describe("ExpenseSheet: ledger chip", () => {
  const chip = (name: string) =>
    screen.queryByLabelText(`Ledger: ${name}. Change`);
  const pick = async (from: string, to: RegExp) => {
    await fireEvent.press(chip(from)!);
    await fireEvent.press(screen.getByLabelText(to));
  };
  const open = async () => {
    await renderSheet();
    await act(async () => openAddExpense());
  };

  it("is hidden with one ledger", async () => {
    await setupData();
    await open();
    expect(chip("Personal")).toBeNull();
  });

  it("adds to the picked ledger, keeping the category by name", async () => {
    await setupData();
    const id = trip();
    await open();
    await fireEvent.changeText(screen.getByLabelText("Amount"), "50");
    await fireEvent.press(screen.getByLabelText("Groceries"));
    await fireEvent.press(chip("Personal")!);
    expect(screen.getByText("Add to")).toBeTruthy();
    expect(screen.getByText("Ledgers you can add to today")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Goa trip/));

    expect(chip("Goa trip")).toBeTruthy();
    await fireEvent.press(screen.getByText("Save"));
    expect(listExpenses()).toHaveLength(0);
    await waitFor(() =>
      expect(useSnackbarStore.getState().current?.message).toBe(
        "Added to Goa trip",
      ),
    );
    await act(async () => setActiveLedger(id, "2026-11-16"));
    expect(listExpenses()).toMatchObject([
      { ledgerId: id, amountPaise: 5000, category: { name: "Groceries" } },
    ]);
  });

  it("asks for a category again when the ledger has none of that name", async () => {
    await setupData();
    trip();
    addCategory({ name: "Pets", icon: "paw", color: "blue" });
    await open();
    await fireEvent.changeText(screen.getByLabelText("Amount"), "50");
    await fireEvent.press(screen.getByLabelText("More categories"));
    await fireEvent.press(screen.getByLabelText("Pets"));
    await pick("Personal", /^Goa trip/);
    expect(screen.queryByLabelText("Pets")).toBeNull();
    await fireEvent.press(screen.getByText("Save"));
    expect(screen.queryByLabelText("Saved")).toBeNull();
  });

  it("moves the date up to the ledger's first day", async () => {
    await setupData();
    trip({ startDate: "2026-11-16" });
    await open();
    await fireEvent.press(screen.getByText("Today · Mon, 16 Nov"));
    await fireEvent.press(screen.getByText("Pick 10 Nov"));
    await pick("Personal", /^Goa trip/);
    expect(screen.getByText("Today · Mon, 16 Nov")).toBeTruthy();
  });

  it("leaves out ended ledgers, and doesn't open on one", async () => {
    await setupData();
    const ended = trip({ endDate: "2026-11-12" });
    trip({ name: "Flat" });
    setActiveLedger(ended, "2026-11-16");
    await open();
    expect(chip("Personal")).toBeTruthy();
    await fireEvent.press(chip("Personal")!);
    expect(screen.getByLabelText(/^Flat/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Goa trip/)).toBeNull();
  });

  it("moves an edited expense and closes", async () => {
    await setupData();
    const tripId = trip();
    const category = listCategories()[0];
    const id = addExpense({
      amountPaise: 5000,
      date: "2026-11-16",
      categoryId: category.id,
      paymentMethod: "cash",
    });
    await renderSheet();
    await act(async () => openExpenseDetail(id));
    expect(chip("Personal")).toBeNull(); // the details have no chip
    await fireEvent.press(screen.getByLabelText("Edit expense"));
    await pick("Personal", /^Goa trip/);
    await fireEvent.press(screen.getByText("Save changes"));

    const moved = getExpense(id)!;
    expect(moved.ledgerId).toBe(tripId);
    expect(moved.category.name).toBe(category.name);
    expect(moved.categoryId).not.toBe(category.id);
    await waitFor(() => expect(useEntrySheetStore.getState().open).toBeNull());
    expect(useSnackbarStore.getState().current?.message).toBe(
      "Moved to Goa trip",
    );
  });
});

describe("ExpenseSheet: the expense goes away while it's open", () => {
  const REMOVED = "This expense was removed";
  const message = () => useSnackbarStore.getState().current?.message;
  const isClosed = () => useEntrySheetStore.getState().open === null;

  async function openDetail(ledgerId?: string) {
    const id = addExpense({
      ledgerId,
      amountPaise: 6000,
      date: "2026-11-16",
      categoryId: listCategories({ ledgerId })[0].id,
      paymentMethod: "upi",
    });
    await renderSheet();
    await act(async () => openExpenseDetail(id));
    expect(isClosed()).toBe(false);
    return id;
  }

  it("closes the details and says so", async () => {
    await setupData();
    const id = await openDetail();
    await act(async () => deleteExpense(id));
    expect(isClosed()).toBe(true);
    expect(message()).toBe(REMOVED);
  });

  it("closes the edit form", async () => {
    await setupData();
    const id = await openDetail();
    await fireEvent.press(screen.getByLabelText("Edit expense"));
    await fireEvent.changeText(screen.getByLabelText("Amount"), "75");
    await act(async () => deleteExpense(id));
    expect(isClosed()).toBe(true);
    expect(message()).toBe(REMOVED);
    expect(getExpense(id)?.amountPaise).toBe(6000);
  });

  it("closes the delete dialog too", async () => {
    await setupData();
    const id = await openDetail();
    await fireEvent.press(screen.getByLabelText("Delete expense"));
    expect(screen.getByText("Delete this expense?")).toBeTruthy();
    await act(async () => deleteExpense(id));
    expect(screen.queryByText("Delete this expense?")).toBeNull();
    expect(isClosed()).toBe(true);
    expect(message()).toBe(REMOVED);
  });

  it("closes when its ledger is deleted", async () => {
    await setupData();
    const tripId = trip();
    await openDetail(tripId);
    await act(async () => deleteLedger(tripId));
    expect(isClosed()).toBe(true);
    expect(message()).toBe(REMOVED);
  });

  it("still says where an expense moved out of a shared ledger went", async () => {
    const { db } = await setupData();
    const tripId = trip();
    setSyncCursor(db, tripId, null);
    const id = await openDetail(tripId);
    await fireEvent.press(screen.getByLabelText("Edit expense"));
    await fireEvent.press(screen.getByLabelText("Ledger: Goa trip. Change"));
    await fireEvent.press(screen.getByLabelText(/^Personal/));
    await fireEvent.press(screen.getByText("Save changes"));
    expect(getExpense(id)?.deletedAt).toBeTruthy();
    await waitFor(() => expect(isClosed()).toBe(true));
    expect(message()).toBe("Moved to Personal");
  });
});
