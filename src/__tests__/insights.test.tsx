import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Insights from "@/app/(tabs)/insights";
import { addExpense, addIncome, getCycleForDate, listCategories } from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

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

const mockNavigate = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useIsFocused: () => true,
  useScrollToTop: () => {},
}));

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
  coverCycles("2026-09-01");
  coverCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  return data;
}

const spend = (
  amountPaise: number,
  date: string,
  categoryId = food,
  note?: string,
  paymentMethod: "upi" | "card" | "bank" | "cash" = "upi",
) => addExpense({ amountPaise, date, categoryId, paymentMethod, note });

async function renderInsights() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Insights />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockNavigate.mockClear();
  useEntrySheetStore.setState({ open: null, prefill: null });
  useSelectedCycleStore.setState({ cycleId: null });
  useCyclePickerStore.setState({ open: false });
});

describe("Insights", () => {
  it("shows the running cycle with deltas, charts and top expenses", async () => {
    await setup();
    addIncome({ amountPaise: 4_500_000, date: "2026-09-25" });
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(1_000_000, "2026-09-26");
    spend(800_000, "2026-10-25", food, "House rent", "bank");
    spend(234_000, "2026-11-14", travel, "Big Bazaar groceries", "card");
    spend(26_000, "2026-11-16", travel, undefined, "upi");
    await renderInsights();

    expect(screen.getByText("Insights")).toBeOnTheScreen();
    expect(screen.getByText("25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("Left so far")).toBeOnTheScreen();
    expect(screen.getByText("₹35,400")).toBeOnTheScreen();
    expect(screen.getByText("▲ ₹1,000 vs last")).toBeOnTheScreen();
    expect(screen.getByText("▲ 6% vs last")).toBeOnTheScreen();
    expect(screen.getByText("9 days to go")).toBeOnTheScreen();
    expect(
      screen.getByText("Running cycle: compared with last cycle's totals."),
    ).toBeOnTheScreen();

    expect(screen.getByText("By category")).toBeOnTheScreen();
    expect(screen.getAllByText("₹10,600")).toHaveLength(2); // Spent and the donut centre
    expect(screen.getByText("Avg ₹461 a day so far")).toBeOnTheScreen();
    expect(screen.getByText("Projected ₹14,287")).toBeOnTheScreen();
    // The tallest day (rent, 25 Oct) has its amount above the bar.
    expect(
      screen.getByText("₹8k", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Today", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Last 3 cycles")).toBeOnTheScreen();
    expect(screen.getByText("Payment methods")).toBeOnTheScreen();
    expect(screen.getByText("Top 3 expenses")).toBeOnTheScreen();
    expect(screen.getByText("House rent")).toBeOnTheScreen();
    expect(screen.getByText("Big Bazaar groceries")).toBeOnTheScreen();
  });

  it("opens a category's drill-down from the donut legend", async () => {
    await setup();
    spend(30_000, "2026-11-01");
    spend(10_000, "2026-11-02", travel);
    await renderInsights();

    await fireEvent.press(screen.getByLabelText(/^Food & Dining: ₹300, 75%/));
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: "/category/[id]",
      params: { id: food },
    });
  });

  it("opens the cycle history from the trend card", async () => {
    await setup();
    await renderInsights();

    expect(screen.getByText("Spent vs income")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "All cycles" }));
    expect(mockNavigate).toHaveBeenCalledWith("/cycles");
  });

  it("opens Goals from the summary", async () => {
    await setup();
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25" });
    await renderInsights();

    await fireEvent.press(screen.getByRole("link", { name: "Goals" }));
    expect(mockNavigate).toHaveBeenCalledWith("/goals");
  });

  it("switches the donut to a share of income", async () => {
    await setup();
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25" });
    spend(1_000_000, "2026-11-01");
    await renderInsights();

    await fireEvent.press(screen.getByText("% of income"));
    expect(screen.getByText("of income spent")).toBeOnTheScreen();
    expect(screen.getAllByText("25%").length).toBeGreaterThan(0);
  });

  it("prompts for income instead of dividing by zero", async () => {
    await setup();
    spend(50_000, "2026-11-01");
    await renderInsights();

    expect(screen.getAllByText("—").length).toBe(2);
    await fireEvent.press(screen.getByText("% of income"));
    expect(screen.getByText("—%")).toBeOnTheScreen();
    const buttons = screen.getAllByText("Add income");
    expect(buttons).toHaveLength(2);
    // Add income takes the Goals link's place: there are no savings to count yet.
    expect(screen.queryByRole("link", { name: "Goals" })).toBeNull();
    await fireEvent.press(buttons[0]);
    expect(useEntrySheetStore.getState().open).toBe("income");
  });

  it("shows a finished cycle's final figures", async () => {
    await setup();
    addIncome({ amountPaise: 4_000_000, date: "2026-09-25" });
    spend(1_000_000, "2026-10-01", food, "Groceries", "cash");
    useSelectedCycleStore.setState({
      cycleId: getCycleForDate("2026-10-01")!.id,
    });
    await renderInsights();

    expect(screen.getByText("25 Sep – 24 Oct")).toBeOnTheScreen();
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    expect(screen.getByText("Finished")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Final figures, compared with the whole previous cycle.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Avg ₹333 a day")).toBeOnTheScreen();
    expect(screen.queryByText(/Projected/)).toBeNull();
    expect(screen.queryByText("Not enough data yet")).toBeNull();
    expect(screen.queryByText("Add income")).toBeNull();
  });

  it("handles a cycle with no data", async () => {
    await setup();
    await renderInsights();

    expect(screen.getByText("Nothing spent this cycle")).toBeOnTheScreen();
    expect(screen.queryByText("By category")).toBeNull();
    expect(screen.queryByText("Payment methods")).toBeNull();
    await fireEvent.press(screen.getByText("Add expense"));
    expect(useEntrySheetStore.getState().open).toBe("expense");
  });

  it("opens the cycle picker from the switcher", async () => {
    await setup();
    await renderInsights();
    await fireEvent.press(
      screen.getByLabelText("Switch cycle. 25 Oct – 24 Nov"),
    );
    expect(useCyclePickerStore.getState().open).toBe(true);
  });
});
