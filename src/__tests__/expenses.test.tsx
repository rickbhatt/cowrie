import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { PortalHost } from "@rn-primitives/portal";

import Expenses from "@/app/(tabs)/expenses";
import { DeleteExpenseDialog } from "@/components/expenses/expense-actions";
import { ExpenseSelectionBar } from "@/components/expenses/selection";
import { addExpense, listCategories, listCycles, listExpenses } from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { NO_FILTERS } from "@/domain/expense-list";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import {
  requestDeleteExpense,
  useDeleteExpenseStore,
} from "@/stores/delete-expense.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { useExpenseFiltersStore } from "@/stores/expense-filters.store";
import { useExpenseSelectionStore } from "@/stores/expense-selection.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { useSnackbarStore } from "@/stores/snackbar.store";
import type { ExpenseInput } from "@/types";

const TODAY = "2026-11-16";

// Rendered outside a navigator: tap-to-top and focus need the tab route, so they're no-ops here.
jest.mock("expo-router", () => ({
  ...jest.requireActual("expo-router"),
  useScrollToTop: () => {},
  useFocusEffect: () => {},
}));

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

// pressto's worklets don't run under reanimated's Jest mock; render its pressables plainly.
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

jest.mock("@/lib/haptics", () => ({ triggerHaptic: jest.fn() }));

// The UI kit's chip row imports gesture-handler, whose UI runtime doesn't exist under Jest.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

// The menu measures its trigger before opening, which never happens under Jest: render each
// row's ⋯ and its items inline instead.
jest.mock("@/components/ui/dropdown-menu", () => {
  const { Pressable } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Pass = ({ children }: { children: React.ReactNode }) => <>{children}</>;
  return {
    DropdownMenu: Pass,
    DropdownMenuContent: Pass,
    DropdownMenuTrigger: (props: Record<string, unknown>) => (
      <Pressable accessibilityRole="button" {...props} />
    ),
    DropdownMenuItem: ({
      variant: _variant,
      ...props
    }: Record<string, unknown>) => (
      <Pressable accessibilityRole="menuitem" {...props} />
    ),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let food: { id: string; name: string };
let transport: { id: string; name: string };

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current; today is Mon 16 Nov). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-10-01");
  coverCycles(TODAY);
  [food, transport] = listCategories();
  return data;
}

function spend(
  note: string,
  amountPaise: number,
  date: string,
  more: Partial<ExpenseInput> = {},
) {
  return addExpense({
    amountPaise,
    date,
    note,
    categoryId: food.id,
    paymentMethod: "upi",
    ...more,
  });
}

/** The canvas's list: two today, one yesterday, two on Fri 13 Nov. */
function seedCanvasList() {
  spend("Chai", 3_000, TODAY, { paymentMethod: "cash" });
  spend("Rapido ride", 8_500, TODAY, { categoryId: transport.id });
  spend("Swiggy order", 42_000, "2026-11-15");
  spend("Electricity bill", 125_000, "2026-11-13", { paymentMethod: "bank" });
  spend("Metro card", 76_000, "2026-11-13", { categoryId: transport.id });
}

async function renderExpenses() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Expenses />
      {/* The tab bar shows this in select mode. */}
      <ExpenseSelectionBar />
      <DeleteExpenseDialog />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

/** The expense rows, top to bottom: buttons labelled "Title, Category · UPI, ₹420". */
const rows = () =>
  screen
    .queryAllByRole("button")
    .filter((node) =>
      /, ₹[\d,.]+$/.test(String(node.props.accessibilityLabel ?? "")),
    );

/** Row titles, top to bottom. */
const rowTitles = () =>
  rows().map((node) => String(node.props.accessibilityLabel).split(", ")[0]);

/** Asks to delete the expense with that note, as its details sheet's Delete does. */
async function requestDelete(note: string) {
  const expense = listExpenses().find((e) => e.note === note)!;
  await act(async () => requestDeleteExpense(expense));
}

const filters = () => useExpenseFiltersStore.getState();

beforeEach(() => {
  useEntrySheetStore.setState({
    open: null,
    prefill: null,
    expenseId: null,
  });
  useDeleteExpenseStore.setState({ expense: null });
  useSelectedCycleStore.setState({ cycleId: null });
  useExpenseFiltersStore.setState({
    search: "",
    filters: NO_FILTERS,
    draft: NO_FILTERS,
    sheet: null,
  });
  useSnackbarStore.setState({ current: null });
  useExpenseSelectionStore.getState().clear();
});

/** The row for the expense with that note, in or out of select mode. */
const rowFor = (note: string) =>
  rows().find((node) =>
    String(node.props.accessibilityLabel).includes(`${note}, `),
  )!;

describe("Expenses", () => {
  it("shows the empty state for a cycle with no expenses", async () => {
    await setup();
    await renderExpenses();

    expect(screen.getByText("Nothing spent this cycle")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Expenses you add between 25 Oct and 24 Nov will show up here, grouped by day.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Payment" })).toBeNull();

    await fireEvent.press(screen.getByText("Add expense"));
    expect(useEntrySheetStore.getState().open).toBe("expense");
  });

  it("groups the cycle's expenses by day with daily totals", async () => {
    await setup();
    seedCanvasList();
    spend("Last cycle", 99_900, "2026-10-24");
    await renderExpenses();

    expect(screen.getByText("25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("5 expenses")).toBeOnTheScreen();
    expect(screen.getByText("₹2,545")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Today, ₹115" })).toBeTruthy();
    expect(
      screen.getByRole("header", { name: "Yesterday, ₹420" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("header", { name: "Fri, 13 Nov, ₹2,010" }),
    ).toBeTruthy();
    expect(rowTitles()).toEqual([
      "Rapido ride",
      "Chai",
      "Swiggy order",
      "Metro card",
      "Electricity bill",
    ]);
    expect(screen.getByText("Rapido ride")).toBeOnTheScreen();
    expect(screen.getAllByText(`${transport.name} · UPI`)).toHaveLength(2);
    expect(screen.queryByText("Last cycle")).toBeNull();
  });

  it("searches notes and category names", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent.changeText(
      screen.getByLabelText("Search expenses"),
      "RIDE",
    );
    expect(rowTitles()).toEqual(["Rapido ride"]);
    expect(screen.getByText("1 expense · filtered")).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText("Search expenses"),
      transport.name.toLowerCase(),
    );
    expect(rowTitles()).toEqual(["Rapido ride", "Metro card"]);

    await fireEvent.press(screen.getByLabelText("Clear search"));
    expect(rowTitles()).toHaveLength(5);
  });

  it("combines the search with category, payment and amount filters", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent.press(screen.getByRole("button", { name: "Payment" }));
    expect(filters().sheet).toBe("payment");
    await fireEvent.press(screen.getByRole("checkbox", { name: "UPI" }));
    // The list waits for "Show …"; the button counts what the choice would show.
    expect(rowTitles()).toHaveLength(5);
    expect(screen.getByText("5 expenses")).toBeOnTheScreen();
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Show 3 expenses" })[0],
    );
    expect(filters().sheet).toBeNull();
    expect(rowTitles()).toEqual(["Rapido ride", "Swiggy order", "Metro card"]);
    expect(screen.getByText("3 expenses · filtered")).toBeOnTheScreen();

    await act(async () => filters().openSheet("category"));
    await fireEvent.press(
      screen.getByRole("checkbox", { name: transport.name }),
    );
    expect(rowTitles()).toHaveLength(3);
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Show 2 expenses" })[0],
    );
    expect(rowTitles()).toEqual(["Rapido ride", "Metro card"]);

    await act(async () => {
      filters().openSheet("amount");
      filters().setAmountRange(10_000, null);
      filters().apply();
    });
    expect(rowTitles()).toEqual(["Metro card"]);
    expect(
      screen.getByRole("button", { name: "Amount filter: ₹100+" }),
    ).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText("Search expenses"),
      "rapido",
    );
    expect(rowTitles()).toEqual([]);
    expect(screen.getByText("No matching expenses")).toBeOnTheScreen();
    expect(screen.getByText("0 expenses · filtered")).toBeOnTheScreen();

    // The amount chip's ✕ clears just that filter.
    await fireEvent.press(screen.getByLabelText("Clear Amount filter: ₹100+"));
    expect(rowTitles()).toEqual(["Rapido ride"]);
    expect(filters().filters.paymentMethods).toEqual(["upi"]);

    await fireEvent.changeText(screen.getByLabelText("Search expenses"), "x");
    await fireEvent.press(screen.getByText("Clear search and filters"));
    expect(rowTitles()).toHaveLength(5);
    expect(screen.getByText("5 expenses")).toBeOnTheScreen();
  });

  it("drops filter choices when the sheet closes without Show", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent.press(screen.getByRole("button", { name: "Payment" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "UPI" }));
    await act(async () => filters().closeSheet());
    expect(rowTitles()).toHaveLength(5);
    expect(filters().filters).toEqual(NO_FILTERS);
  });

  it("filters by an amount typed into the Amount sheet", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await act(async () => filters().openSheet("amount"));
    await fireEvent.changeText(screen.getByLabelText("Min amount"), "420");
    await fireEvent.changeText(screen.getByLabelText("Max amount"), "1,000");
    expect(rowTitles()).toHaveLength(5);
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Show 2 expenses" })[0],
    );
    expect(rowTitles()).toEqual(["Swiggy order", "Metro card"]);
    expect(
      screen.getByRole("button", { name: "Amount filter: ₹420 – ₹1,000" }),
    ).toBeOnTheScreen();
  });

  it("shows the min-over-max error after typing pauses and blocks Show", async () => {
    jest.useFakeTimers();
    try {
      await setup();
      seedCanvasList();
      await renderExpenses();

      await act(async () => filters().openSheet("amount"));
      await fireEvent.changeText(screen.getByLabelText("Min amount"), "500");
      await fireEvent.changeText(screen.getByLabelText("Max amount"), "1");
      expect(screen.queryByText("Min is more than max")).toBeNull();
      // "Show …" is off straight away, before the error appears (the Amount sheet renders last).
      const show = () =>
        screen.getAllByRole("button", { name: "No matches" }).at(-1)!;
      expect(show()).toBeDisabled();

      await act(async () => jest.advanceTimersByTime(649));
      expect(screen.queryByText("Min is more than max")).toBeNull();
      await act(async () => jest.advanceTimersByTime(1));
      expect(screen.getByText("Min is more than max")).toBeOnTheScreen();
      await fireEvent.press(show());
      expect(filters().sheet).toBe("amount");
      expect(filters().filters).toEqual(NO_FILTERS);

      await fireEvent.changeText(screen.getByLabelText("Max amount"), "1,000");
      expect(screen.queryByText("Min is more than max")).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("opens an expense's details from its row", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    const swiggy = listExpenses().find((e) => e.note === "Swiggy order")!;
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Swiggy order, Food & Dining · UPI, ₹420",
      }),
    );
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "expense",
      expenseId: swiggy.id,
    });
  });

  it("asks before deleting, and keeps the row on Cancel", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await requestDelete("Swiggy order");
    expect(screen.getByText("Delete this expense?")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Swiggy order · ₹420 on Sun, 15 Nov will be removed from this cycle.",
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Cancel"));
    expect(screen.queryByText("Delete this expense?")).toBeNull();
    expect(rowTitles()).toContain("Swiggy order");
    expect(useSnackbarStore.getState().current).toBeNull();
  });

  it("deletes a row once confirmed", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await requestDelete("Swiggy order");
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));

    expect(screen.queryByText("Delete this expense?")).toBeNull();
    expect(rowTitles()).toEqual([
      "Rapido ride",
      "Chai",
      "Metro card",
      "Electricity bill",
    ]);
    expect(screen.queryByRole("header", { name: /^Yesterday/ })).toBeNull();
    expect(screen.getByText("4 expenses")).toBeOnTheScreen();
    expect(screen.getByText("₹2,125")).toBeOnTheScreen();
    expect(useSnackbarStore.getState().current).toMatchObject({
      message: "Expense deleted",
    });
    expect(useSnackbarStore.getState().current?.actionLabel).toBeUndefined();
  });

  it("long-press starts select mode, and taps then select or unselect rows", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent(rowFor("Swiggy order"), "longPress");
    expect(screen.getAllByText("1 selected")).toHaveLength(2);
    expect(rowFor("Swiggy order").props.accessibilityLabel).toBe(
      "Selected, Swiggy order, Food & Dining · UPI, ₹420",
    );
    expect(rowFor("Chai").props.accessibilityLabel).toMatch(/^Not selected, /);
    expect(screen.queryByRole("button", { name: /^Switch cycle/ })).toBeNull();

    // A tap selects instead of opening the details.
    await fireEvent.press(rowFor("Chai"));
    expect(useEntrySheetStore.getState().open).toBeNull();
    expect(screen.getAllByText("2 selected")).toHaveLength(2);

    await fireEvent.press(rowFor("Chai"));
    await fireEvent.press(rowFor("Swiggy order"));
    // Unselecting the last one ends select mode.
    expect(
      screen.queryByRole("button", { name: "Cancel selection" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /^Switch cycle/ }),
    ).toBeOnTheScreen();
    await fireEvent.press(rowFor("Chai"));
    expect(useEntrySheetStore.getState().open).toBe("expense");
  });

  it("selects all listed expenses, and Cancel leaves select mode", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent(rowFor("Chai"), "longPress");
    await fireEvent.press(screen.getByRole("button", { name: "Select all" }));
    expect(screen.getAllByText("5 selected")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Select all" })).toBeNull();

    await fireEvent.press(
      screen.getByRole("button", { name: "Cancel selection" }),
    );
    expect(useExpenseSelectionStore.getState().selected).toEqual({});
    expect(rowFor("Chai").props.accessibilityLabel).toMatch(/^Chai, /);
  });

  it("keeps only listed expenses selected when the search narrows the list", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent(rowFor("Chai"), "longPress");
    await fireEvent.press(rowFor("Metro card"));
    await fireEvent.changeText(
      screen.getByLabelText("Search expenses"),
      "metro",
    );
    expect(Object.keys(useExpenseSelectionStore.getState().selected)).toEqual([
      listExpenses().find((e) => e.note === "Metro card")!.id,
    ]);
  });

  it("deletes the selected expenses at once, after confirming", async () => {
    await setup();
    seedCanvasList();
    await renderExpenses();

    await fireEvent(rowFor("Swiggy order"), "longPress");
    await fireEvent.press(rowFor("Metro card"));
    await fireEvent.press(
      screen.getByRole("button", { name: "Delete 2 expenses" }),
    );
    expect(screen.getByText("Delete 2 expenses?")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "2 expenses totalling ₹1,180 will be removed from this cycle.",
      ),
    ).toBeOnTheScreen();

    // Cancel keeps them, still selected.
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Delete 2 expenses?")).toBeNull();
    expect(rows()).toHaveLength(5);
    expect(screen.getAllByText("2 selected")).toHaveLength(2);

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete 2 expenses" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));

    expect(screen.queryByText("Delete 2 expenses?")).toBeNull();
    expect(rowTitles()).toEqual(["Rapido ride", "Chai", "Electricity bill"]);
    expect(screen.getByText("3 expenses")).toBeOnTheScreen();
    expect(useExpenseSelectionStore.getState().selected).toEqual({});
    expect(useSnackbarStore.getState().current).toMatchObject({
      message: "2 expenses deleted",
    });
  });

  it("shows the cycle picked in the cycle picker, and opens the picker", async () => {
    await setup();
    seedCanvasList();
    spend("Last cycle", 99_900, "2026-10-24");
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;
    useSelectedCycleStore.setState({ cycleId: previous.id });
    await renderExpenses();

    expect(rowTitles()).toEqual(["Last cycle"]);
    const header = screen.getByRole("header", { name: "Sat, 24 Oct, ₹999" });
    expect(within(header).getByText("Sat, 24 Oct")).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole("button", { name: "Switch cycle. 25 Sep – 24 Oct" }),
    );
    expect(useCyclePickerStore.getState().open).toBe(true);
  });
});
