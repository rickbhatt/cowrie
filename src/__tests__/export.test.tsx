import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import ExportScreen from "@/app/settings/export";
import {
  addExpense,
  addIncome,
  getCycleForDate,
  listCategories,
  setCycleBudget,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    canGoBack: () => true,
  }),
}));

// Sheet scrolls its content with gesture-handler's ScrollView, whose UI runtime doesn't exist
// under Jest.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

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

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let food: string;

/** Monthly cycles from the 25th: 25 Sep – 24 Oct (finished), 25 Oct – 24 Nov (current, 9 days left). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-10-01");
  coverCycles(TODAY);
  [food] = listCategories().map((c) => c.id);
  return data;
}

const spend = (amountPaise: number, date: string) =>
  addExpense({ amountPaise, date, categoryId: food, paymentMethod: "upi" });

async function renderExport() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ExportScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  useSelectedCycleStore.setState({ cycleId: null });
});

describe("Export", () => {
  it("starts on the current cycle and lists what its PDF holds", async () => {
    await setup();
    setCycleBudget(getCycleForDate(TODAY)!.id, 4_500_000);
    addIncome({ amountPaise: 4_800_000, date: "2026-10-25" });
    spend(120_000, "2026-11-01");
    spend(30_000, "2026-11-10");
    await renderExport();

    expect(
      screen.getByLabelText("Cycle 25 Oct – 24 Nov, Running · 9 days left. Change"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Running · 9 days left")).toBeOnTheScreen();
    expect(screen.getByText("Cowrie_25Oct-24Nov.pdf")).toBeOnTheScreen();
    expect(screen.getByText("A4 · 2 pages")).toBeOnTheScreen();
    expect(
      screen.getByText("₹48,000 income · ₹45,000 budget"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Income vs spent, by category")).toBeOnTheScreen();
    expect(screen.getByText("2 expenses · 1 income")).toBeOnTheScreen();
  });

  it("switches to a finished cycle from the picker, without changing the tabs' cycle", async () => {
    await setup();
    spend(50_000, "2026-10-01");
    await renderExport();

    await fireEvent.press(screen.getByText("Change"));
    await fireEvent.press(screen.getByText("25 Sep – 24 Oct"));

    expect(
      screen.getByLabelText("Cycle 25 Sep – 24 Oct, Finished. Change"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Finished")).toBeOnTheScreen();
    expect(screen.getByText("Cowrie_25Sep-24Oct.pdf")).toBeOnTheScreen();
    expect(screen.getByText("A4 · 2 pages")).toBeOnTheScreen();
    expect(screen.getByText("1 expense")).toBeOnTheScreen();
    expect(useSelectedCycleStore.getState().cycleId).toBeNull();
  });

  it("leaves out sections an empty cycle's PDF doesn't have", async () => {
    await setup();
    await renderExport();

    expect(screen.getByText("A4 · 1 page")).toBeOnTheScreen();
    expect(screen.getByText("No income · No budget")).toBeOnTheScreen();
    expect(screen.queryByText("Spending analysis")).toBeNull();
    expect(screen.queryByText("Every transaction")).toBeNull();
  });
});
