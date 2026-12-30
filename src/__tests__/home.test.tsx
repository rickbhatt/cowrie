import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Home from "@/app/(tabs)/index";
import {
  addExpense,
  addGoal,
  addIncome,
  createLedger,
  getActiveLedger,
  getCycleForDate,
  listCategories,
  listCycles,
  getDefaultBudget,
  markGoalAchieved,
  pinGoal,
  setActiveLedger,
  setCycleBudget,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { useExpenseFiltersStore } from "@/stores/expense-filters.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { LedgerInput } from "@/types";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

const mockNavigate = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useScrollToTop: () => {},
  // Keeps the announcement sheet down; its own test covers it.
  useIsFocused: () => false,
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

jest.mock("@/lib/haptics", () => ({ triggerHaptic: jest.fn() }));

// The UI kit's chip row imports gesture-handler, whose UI runtime doesn't exist under Jest.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let food: string;
let travel: string;

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (today is day 23 of 31). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-10-01");
  coverCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  return data;
}

const spend = (
  amountPaise: number,
  date: string,
  categoryId = food,
  note?: string,
) => addExpense({ amountPaise, date, categoryId, paymentMethod: "upi", note });

async function renderHome() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Home />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockNavigate.mockClear();
  useEntrySheetStore.setState({ open: null, prefill: null });
  useSelectedCycleStore.setState({ cycleId: null });
});

describe("Home", () => {
  it("shows the empty state with no income and no expenses", async () => {
    await setup();
    await renderHome();

    // The header; the bottom-sheet mock also renders the (closed) budget sheet's subtitle.
    expect(screen.getAllByText("25 Oct – 24 Nov")[0]).toBeOnTheScreen();
    expect(screen.getByText("9 days left")).toBeOnTheScreen();
    expect(screen.getByText("Left so far")).toBeOnTheScreen();
    expect(screen.getByText("—")).toBeOnTheScreen();
    expect(screen.getByText("Add income")).toBeOnTheScreen();
    expect(screen.getByText("No expenses yet")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Budget:/)).toBeNull();
    expect(screen.queryByLabelText("Income")).toBeNull();

    await fireEvent.press(screen.getByText("Add expense"));
    expect(useEntrySheetStore.getState().open).toBe("expense");
  });

  it("opens an empty Add income when there's no amount to suggest", async () => {
    await setup();
    await renderHome();
    expect(screen.queryByText("Other amount")).toBeNull();
    await fireEvent.press(screen.getByText("Add income"));
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      prefill: null,
    });
  });

  it("summarises a cycle with income, spending and a budget", async () => {
    await setup();
    setCycleBudget(getCycleForDate(TODAY)!.id, 3_000_000);
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(800_000, "2026-10-26", travel, "Rent share");
    spend(1_040_000, TODAY, food, "Groceries run");
    await renderHome();

    expect(screen.getByText("₹46,000")).toBeOnTheScreen();
    expect(screen.getByText("₹27,600")).toBeOnTheScreen();
    expect(screen.getByLabelText("40% of income spent")).toBeOnTheScreen();
    expect(screen.getByText("Day 23 of 31")).toBeOnTheScreen();
    expect(screen.getByText("₹18,400 of ₹46,000")).toBeOnTheScreen();
    expect(screen.getByText("71% of cycle gone")).toBeOnTheScreen();
    // 18,400 over 23 of 31 days ≈ ₹24,800, inside the ₹30,000 budget.
    expect(screen.getByText("On track for ₹24,800")).toBeOnTheScreen();
    expect(screen.getByText("Groceries run")).toBeOnTheScreen();
    expect(screen.getByText("Today · UPI")).toBeOnTheScreen();
    expect(screen.queryByText("No expenses yet")).toBeNull();
    expect(screen.queryByText("Add income")).toBeNull();

    await fireEvent.press(screen.getByText("See all"));
    expect(mockNavigate).toHaveBeenCalledWith("/expenses");
    await fireEvent.press(screen.getByText("Insights"));
    expect(mockNavigate).toHaveBeenCalledWith("/insights");
  });

  it("shows the pinned goal's progress and opens it", async () => {
    await setup();
    // It counts from the running cycle, so only its starting amount is saved so far.
    const id = addGoal(
      {
        name: "Emergency fund",
        icon: "sack",
        color: "teal",
        targetPaise: 1_50_000_00,
        startingPaise: 92_062_00,
      },
      TODAY,
    );
    addGoal(
      {
        name: "New phone",
        icon: "phone",
        color: "pink",
        targetPaise: 80_000_00,
      },
      TODAY,
    );
    pinGoal(id);
    await renderHome();

    expect(screen.getByText("Emergency fund")).toBeOnTheScreen();
    expect(screen.getByText("61%")).toBeOnTheScreen();
    expect(screen.getByText("₹92,062 of ₹1,50,000")).toBeOnTheScreen();
    expect(screen.queryByText("New phone")).toBeNull();

    await fireEvent.press(
      screen.getByLabelText("Emergency fund, 61%, ₹92,062 of ₹1,50,000"),
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: "/goals/[id]",
      params: { id },
    });
  });

  it("shows no goal card, and no prompt, without a pinned goal", async () => {
    await setup();
    const id = addGoal(
      {
        name: "Goa trip",
        icon: "plane",
        color: "cyan",
        targetPaise: 40_000_00,
      },
      TODAY,
    );
    await renderHome();
    expect(screen.queryByText("Goa trip")).toBeNull();
    expect(screen.queryByText(/goal/i)).toBeNull();

    pinGoal(id);
    await act(async () => {});
    expect(screen.getByText("Goa trip")).toBeOnTheScreen();

    // Achieving it unpins it.
    await act(async () => markGoalAchieved(id));
    expect(screen.queryByText("Goa trip")).toBeNull();
  });

  it("opens the Income list from the Income card, with no header button", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    await renderHome();

    expect(screen.queryByLabelText("Income")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Income ₹46,000"));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("/income");
  });

  it("lists the top three categories, largest first", async () => {
    await setup();
    const ids = listCategories().map((c) => c.id);
    ids.slice(0, 4).forEach((id, i) => spend((i + 1) * 10_000, TODAY, id));
    await renderHome();

    const names = listCategories().map((c) => c.name);
    const shown = screen
      .getAllByLabelText(/of spending$/)
      .map((node) => node.props.accessibilityLabel as string);
    expect(shown).toHaveLength(3);
    expect(shown[0]).toMatch(new RegExp(`^${escape(names[3])}: ₹400, 40%`));
    expect(shown[2]).toMatch(new RegExp(`^${escape(names[1])}: ₹200, 20%`));
  });

  it("offers last cycle's income as a one-tap add in the summary card", async () => {
    await setup();
    addIncome({ amountPaise: 4_000_000, date: "2026-09-25" });
    spend(65_000, TODAY);
    await renderHome();

    expect(
      screen.getByText(
        "Add this cycle's income to see how much of it you're spending.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Set budget")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Add ₹40,000"));
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      prefill: { amountPaise: 4_000_000 },
    });

    await fireEvent.press(screen.getByText("Other amount"));
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      prefill: null,
    });
  });

  it("updates when an expense is added", async () => {
    await setup();
    await renderHome();
    expect(screen.getByText("No expenses yet")).toBeOnTheScreen();

    await act(async () => {
      spend(4200, TODAY, food, "Chai");
    });
    expect(screen.getByText("Chai")).toBeOnTheScreen();
    expect(screen.queryByText("No expenses yet")).toBeNull();
  });

  it("shows a finished cycle picked in the cycle picker", async () => {
    await setup();
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;
    addIncome({ amountPaise: 4_800_000, date: "2026-09-25" });
    spend(3_080_000, "2026-10-01");
    useSelectedCycleStore.setState({ cycleId: previous.id });
    await renderHome();

    // The header; the bottom-sheet mock also renders the (closed) budget sheet's subtitle.
    expect(screen.getAllByText("25 Sep – 24 Oct")[0]).toBeOnTheScreen();
    expect(screen.getByText("Finished")).toBeOnTheScreen();
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    expect(screen.getByText("₹17,200")).toBeOnTheScreen();
    expect(screen.getByText("Cycle finished")).toBeOnTheScreen();
  });

  it("opens the cycle picker from the header", async () => {
    await setup();
    await renderHome();

    await fireEvent.press(
      screen.getByRole("button", { name: /^Switch cycle\. 25 Oct – 24 Nov/ }),
    );
    expect(useCyclePickerStore.getState().open).toBe(true);
  });

  it("sets a budget from the budget row and shows its status", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(1_840_000, TODAY);
    await renderHome();

    await fireEvent.press(screen.getByText("Set budget"));
    expect(screen.getByText("₹18,400 spent")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "20000");
    // 18,400 over 23 of 31 days ≈ ₹24,800, past ₹20,000.
    expect(
      screen.getByText("₹18,400 spent · heading to ₹24,800"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Save budget"));

    expect(getCycleForDate(TODAY)!.budgetPaise).toBe(2_000_000);
    expect(getDefaultBudget()).toBe(2_000_000);
    expect(screen.getByText("Heading to ₹24,800")).toBeOnTheScreen();
    expect(screen.queryByText("Set budget")).toBeNull();
  });

  it("edits a finished cycle's budget", async () => {
    await setup();
    const finished = listCycles().at(-1)!;
    setCycleBudget(finished.id, 1_000_000);
    spend(800_000, "2026-10-01");
    useSelectedCycleStore.setState({ cycleId: finished.id });
    await renderHome();

    await fireEvent.press(screen.getByText("Under by ₹2,000"));
    // The header and the sheet's subtitle.
    expect(screen.getAllByText("25 Sep – 24 Oct")).toHaveLength(2);
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "7000");
    await fireEvent.press(
      screen.getByRole("switch", { name: "Use as default for future cycles" }),
    );
    await fireEvent.press(screen.getByText("Save budget"));

    expect(getCycleForDate("2026-10-01")).toMatchObject({
      startDate: "2026-09-25",
      endDate: "2026-10-24",
      budgetPaise: 700_000,
    });
    expect(getDefaultBudget()).toBeNull();
    expect(screen.getByText("Over by ₹1,000")).toBeOnTheScreen();
  });
});

describe("Home's ledger switcher", () => {
  const trip = (changes: Partial<LedgerInput> = {}) =>
    createLedger(
      {
        name: "Goa trip",
        icon: "plane",
        color: "blue",
        usesCycles: false,
        tracksIncome: false,
        tracksBudget: true,
        startDate: "2026-11-14",
        endDate: "2026-11-20",
        budgetPaise: null,
        ...changes,
      },
      TODAY,
    );
  const pill = () => screen.queryByRole("button", { name: /^Ledger: / });

  it("has no pill with one ledger", async () => {
    await setup();
    await renderHome();
    expect(pill()).toBeNull();
  });

  it("switches Home to the ledger picked and drops the old cycle and filters", async () => {
    await setup();
    spend(4200, TODAY, food, "Chai");
    const id = trip();
    useSelectedCycleStore.setState({ cycleId: listCycles().at(-1)!.id });
    useExpenseFiltersStore.getState().setSearch("chai");
    await renderHome();
    expect(pill()).toHaveAccessibleName("Ledger: Personal. Switch ledger");

    await fireEvent.press(pill()!);
    const row = screen.getByRole("radio", { name: /^Goa trip/ });
    expect(row).toHaveAccessibleName("Goa trip. Only you · 14 Nov – 20 Nov");
    expect(screen.getByRole("radio", { name: /^Personal/ })).toBeChecked();
    await fireEvent.press(row);

    expect(getActiveLedger().id).toBe(id);
    expect(pill()).toHaveAccessibleName("Ledger: Goa trip. Switch ledger");
    expect(screen.queryByText("Chai")).toBeNull();
    expect(useSelectedCycleStore.getState().cycleId).toBeNull();
    expect(useExpenseFiltersStore.getState().search).toBe("");
    // Without cycles there's no cycle to pick.
    expect(screen.queryByRole("button", { name: /^Switch cycle/ })).toBeNull();
    expect(
      screen.getByLabelText("14 Nov – 20 Nov, Ends in 4 days"),
    ).toBeTruthy();
  });

  it("keeps the way back on a ledger with no end date", async () => {
    await setup();
    setActiveLedger(trip({ endDate: null }), TODAY);
    await renderHome();
    expect(screen.getByLabelText("From 14 Nov, No end date")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: /^Personal/ }));
    expect(getActiveLedger().name).toBe("Personal");
    expect(screen.getByText("9 days left")).toBeOnTheScreen();
  });

  it("puts ended ledgers under their label and opens Manage ledgers", async () => {
    await setup();
    await renderHome();
    expect(screen.queryByText("Ended")).toBeNull();
    await act(async () => {
      trip({ startDate: "2026-11-01", endDate: "2026-11-05" });
    });
    expect(screen.getByText("Ended")).toBeOnTheScreen();
    expect(screen.getByText("Ended 5 Nov · only you")).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole("button", { name: "Manage ledgers" }),
    );
    expect(mockNavigate).toHaveBeenCalledWith("/ledgers");
  });
});

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
