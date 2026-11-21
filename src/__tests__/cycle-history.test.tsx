import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import CycleHistoryScreen from "@/app/cycles";
import {
  addExpense,
  addIncome,
  ensureCycles,
  getCycleForDate,
  listCategories,
} from "@/data";
import { setupData } from "@/data/test-utils";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
let mockCanGoBack = true;
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    navigate: mockNavigate,
    canGoBack: () => mockCanGoBack,
  }),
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

// The UI kit's chip module (Badge) imports gesture-handler, whose UI runtime doesn't exist
// under Jest.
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

/** Monthly cycles from the 25th: 25 Aug – 24 Sep, 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-09-01");
  ensureCycles(TODAY);
  [food] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string) =>
  addExpense({ amountPaise, date, categoryId: food, paymentMethod: "upi" });

async function renderHistory() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <CycleHistoryScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockBack.mockClear();
  mockReplace.mockClear();
  mockNavigate.mockClear();
  mockCanGoBack = true;
  useSelectedCycleStore.setState({ cycleId: null });
});

describe("Cycle history", () => {
  it("lists every cycle with its savings, newest first, under the totals", async () => {
    await setup();
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    spend(1_840_000, "2026-11-15");
    addIncome({ amountPaise: 4_800_000, date: "2026-09-25" });
    spend(3_080_000, "2026-10-24");
    addIncome({ amountPaise: 1_000_000, date: "2026-08-25" });
    spend(1_120_000, "2026-09-01");
    await renderHistory();

    expect(screen.getByText("Cycle history")).toBeOnTheScreen();
    // Finished cycles only: saved 17,200 − 1,200 of 58,000 income.
    expect(screen.getByText("Avg savings rate")).toBeOnTheScreen();
    expect(screen.getByText("28%")).toBeOnTheScreen();
    expect(screen.getByText("Saved, 2 cycles")).toBeOnTheScreen();
    expect(screen.getByText("₹16,000")).toBeOnTheScreen();

    const rows = screen.getAllByLabelText(/^\d+ \w+ – \d+ \w+/);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      "25 Oct – 24 Nov, in progress. 60% so far. Spent ₹18,400, income ₹46,000",
      "25 Sep – 24 Oct. 36% saved. Spent ₹30,800, income ₹48,000",
      "25 Aug – 24 Sep. Overspent ₹1,200. Spent ₹11,200, income ₹10,000",
    ]);
    expect(screen.getByText("In progress")).toBeOnTheScreen();
  });

  it("handles cycles with no income", async () => {
    await setup();
    spend(500_000, "2026-09-01");
    await renderHistory();

    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    expect(screen.getByText("No income yet")).toBeOnTheScreen();
    expect(screen.getAllByText("No income")).toHaveLength(2);
    expect(screen.getAllByText("₹0").length).toBeGreaterThan(0);
  });

  it("opens Insights for a past cycle", async () => {
    await setup();
    await renderHistory();

    await fireEvent.press(screen.getByLabelText(/^25 Sep – 24 Oct\./));
    expect(useSelectedCycleStore.getState().cycleId).toBe(
      getCycleForDate("2026-10-01")!.id,
    );
    expect(mockNavigate).toHaveBeenCalledWith("/insights");
  });

  it("follows today again when the current cycle is picked", async () => {
    await setup();
    useSelectedCycleStore.setState({
      cycleId: getCycleForDate("2026-10-01")!.id,
    });
    await renderHistory();

    await fireEvent.press(screen.getByLabelText(/^25 Oct – 24 Nov,/));
    expect(useSelectedCycleStore.getState().cycleId).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith("/insights");
  });

  it("goes back, or to Insights when opened directly", async () => {
    await setup();
    await renderHistory();

    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockBack).toHaveBeenCalled();

    mockCanGoBack = false;
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockReplace).toHaveBeenCalledWith("/insights");
  });
});
