import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import CategoryDetailScreen from "@/app/category/[id]";
import { addExpense, addIncome, getCycleForDate, listCategories } from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

let mockId = "";
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockCanGoBack = true;
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: mockId }),
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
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
let travel: string;

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (today is day 23 of 31). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-09-01");
  coverCycles(TODAY);
  [food, travel] = listCategories().map((c) => c.id);
  mockId = food;
  return data;
}

const spend = (
  amountPaise: number,
  date: string,
  categoryId = food,
  note?: string,
  paymentMethod: "upi" | "card" | "bank" | "cash" = "upi",
) => addExpense({ amountPaise, date, categoryId, paymentMethod, note });

async function renderDetail() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <CategoryDetailScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack = true;
  useEntrySheetStore.getState().hide();
  useSelectedCycleStore.setState({ cycleId: null });
});

describe("Category drill-down", () => {
  it("shows the category's amount, shares, delta, trend and expenses", async () => {
    await setup();
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25" });
    spend(50_000, "2026-10-01"); // previous cycle, by day 23
    spend(42_000, "2026-11-15", food, "Swiggy order");
    spend(3_000, "2026-11-16", food, "Chai", "cash");
    spend(55_000, "2026-11-10", travel);
    await renderDetail();

    expect(screen.getByText("25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("Food & Dining")).toBeOnTheScreen();
    expect(screen.getByText("2 expenses this cycle")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "₹450. 45% of spending · 1% of income. ▼ 10% vs last",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^Spending in Food & Dining over the last \d+ cycles: /,
      ),
    ).toBeOnTheScreen();
    // Month spans sit over two lines ("Sep –" / "Oct").
    expect(screen.getByText("Sep –\nOct")).toBeOnTheScreen();
    expect(screen.getByText("Oct –\nNov")).toBeOnTheScreen();

    expect(screen.getByText("Newest first")).toBeOnTheScreen();
    expect(screen.getByText("Chai")).toBeOnTheScreen();
    expect(screen.getByText("Today · Cash")).toBeOnTheScreen();
    expect(screen.getByText("₹30")).toBeOnTheScreen();
    expect(screen.getByText("Swiggy order")).toBeOnTheScreen();
    expect(screen.getByText("Yesterday · UPI")).toBeOnTheScreen();
    expect(screen.getByText("₹420")).toBeOnTheScreen();
    expect(screen.queryByText("Travel")).toBeNull();
  });

  it("doesn't edit from a row (that's on the Expenses list)", async () => {
    await setup();
    spend(3_000, "2026-11-16", food, "Chai");
    await renderDetail();

    expect(screen.queryByRole("button", { name: /Chai/ })).toBeNull();
    await fireEvent.press(screen.getByText("Chai"));
    expect(useEntrySheetStore.getState().open).toBeNull();
  });

  it("shows the picked finished cycle against the one before it", async () => {
    await setup();
    spend(20_000, "2026-10-20");
    useSelectedCycleStore.setState({
      cycleId: getCycleForDate("2026-10-20")!.id,
    });
    await renderDetail();

    expect(screen.getByText("25 Sep – 24 Oct")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "₹200. 100% of spending · no income yet. ▲ ₹200 vs Aug–Sep",
      ),
    ).toBeOnTheScreen();
  });

  it("handles a category with nothing spent, and updates live", async () => {
    await setup();
    await renderDetail();

    expect(screen.getByText("No expenses this cycle")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "₹0. Nothing spent this cycle · no income yet. No change vs last",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Nothing spent on Food & Dining in this cycle."),
    ).toBeOnTheScreen();

    await act(async () => {
      spend(12_000, "2026-11-03", food, "Lunch");
    });
    expect(await screen.findByText("Lunch")).toBeOnTheScreen();
    expect(screen.getByText("1 expense this cycle")).toBeOnTheScreen();
  });

  it("says when the category doesn't exist, and goes back", async () => {
    await setup();
    mockId = "missing";
    await renderDetail();

    expect(screen.getByText("Category not found")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockBack).toHaveBeenCalled();

    mockCanGoBack = false;
    await fireEvent.press(screen.getByText("Back to Insights"));
    expect(mockReplace).toHaveBeenCalledWith("/insights");
  });
});
