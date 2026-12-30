/*
 * Every screen that follows the active ledger's switches, for ledgers with Cycles, Income and
 * Budget on and off. Personal (everything on) is covered by each screen's own test.
 */
import { PortalHost } from "@rn-primitives/portal";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Expenses from "@/app/(tabs)/expenses";
import Home from "@/app/(tabs)/index";
import Insights from "@/app/(tabs)/insights";
import Manage from "@/app/(tabs)/manage";
import CycleHistoryScreen from "@/app/cycles";
import IncomeScreen from "@/app/income";
import ExportScreen from "@/app/settings/export";
import IncomeBudgetSettings from "@/app/settings/income-budget";
import {
  addExpense,
  addIncome,
  createLedger,
  getCycleReport,
  getDefaultBudget,
  getLedgerView,
  listCategories,
  listCycles,
  setActiveLedger,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import type { LedgerInput } from "@/types";

const TODAY = "2026-11-16";
jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

const mockNavigate = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  Link: ({ children }: { children: React.ReactNode }) => children,
  useScrollToTop: () => {},
  useIsFocused: () => false,
  useFocusEffect: () => {},
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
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

// The UI kit's chip row and the category list import gesture-handler, whose UI runtime
// doesn't exist under Jest.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  usePanGesture: () => ({}),
}));

// The native picker: a button that picks `mockPickDate`, standing in for the system picker.
let mockPickDate = new Date(2026, 10, 27, 12);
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
        onPress={() => onValueChange({}, mockPickDate)}
      >
        <Text>Pick a date</Text>
      </Pressable>
    ),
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

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Switches to a new ledger: a trip on 14 – 20 Nov (day 3 of 7 today) with a ₹10,000 budget. */
async function withLedger(changes: Partial<LedgerInput>) {
  const data = await setupData();
  coverCycles(TODAY);
  const id = createLedger(
    {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      startDate: "2026-11-14",
      endDate: "2026-11-20",
      budgetPaise: 1_000_000,
      ...changes,
    },
    TODAY,
  );
  setActiveLedger(id, TODAY);
  return { ...data, id };
}

const spend = (amountPaise: number, date = TODAY) =>
  addExpense({
    amountPaise,
    date,
    categoryId: listCategories()[0].id,
    paymentMethod: "upi",
  });

async function renderScreen(Screen: () => React.ReactNode) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

const SCREENS = {
  Home,
  Insights,
  Expenses,
  Manage,
  "Income & budget": IncomeBudgetSettings,
  Export: ExportScreen,
};

beforeEach(() => {
  mockNavigate.mockClear();
  useSelectedCycleStore.setState({ cycleId: null });
});

describe("Home", () => {
  it("measures against the budget with Income off", async () => {
    await withLedger({});
    spend(400_000);
    await renderScreen(Home);

    expect(screen.getByText("Spent of budget")).toBeOnTheScreen();
    expect(screen.getByLabelText("40% of budget spent")).toBeOnTheScreen();
    expect(screen.getByText("₹4,000 of ₹10,000")).toBeOnTheScreen();
    expect(screen.getByText("3 of 7 days gone")).toBeOnTheScreen();
    expect(screen.getByText("Day 3 of 7")).toBeOnTheScreen();
    expect(screen.getByText("Left of budget")).toBeOnTheScreen();
    expect(screen.getByText("₹6,000")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Budget: /)).toBeNull();
  });

  it("asks for a budget when there's none to measure against", async () => {
    await withLedger({ budgetPaise: null });
    await renderScreen(Home);
    expect(screen.getByText(/^Set a budget to see/)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Set budget" }),
    ).toBeOnTheScreen();
  });

  it("shows only the total with Income and Budget off", async () => {
    await withLedger({ tracksBudget: false, budgetPaise: null });
    spend(400_000);
    await renderScreen(Home);
    expect(screen.getByText("Total spent")).toBeOnTheScreen();
    expect(screen.getByLabelText("₹4,000 spent")).toBeOnTheScreen();
    expect(screen.queryByText(/budget/i)).toBeNull();
  });

  it("has no budget with only Income on", async () => {
    await withLedger({
      tracksIncome: true,
      tracksBudget: false,
      budgetPaise: null,
    });
    addIncome({ amountPaise: 1_000_000, date: TODAY });
    spend(400_000);
    await renderScreen(Home);
    expect(screen.getByText("Spent of income")).toBeOnTheScreen();
    expect(screen.getByLabelText("40% of income spent")).toBeOnTheScreen();
    expect(screen.queryByText(/budget/i)).toBeNull();
  });

  it("shows income and the budget row with both on", async () => {
    await withLedger({ tracksIncome: true });
    addIncome({ amountPaise: 1_000_000, date: TODAY });
    spend(400_000);
    await renderScreen(Home);
    expect(screen.getByText("Spent of income")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Budget: /)).toBeOnTheScreen();
  });

  it("counts days, with no share of time, when there's no end date", async () => {
    await withLedger({ endDate: null });
    spend(400_000);
    await renderScreen(Home);
    expect(screen.getByLabelText("From 14 Nov, No end date")).toBeOnTheScreen();
    expect(screen.getByText("Day 3")).toBeOnTheScreen();
    expect(screen.queryByText(/gone$/)).toBeNull();
  });
});

describe("Insights", () => {
  it("has no income figures with Income off", async () => {
    await withLedger({});
    spend(400_000);
    await renderScreen(Insights);
    expect(screen.getByLabelText(/^Budget, ₹10,000/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Left of budget, ₹6,000/)).toBeOnTheScreen();
    expect(screen.queryByText("Savings rate")).toBeNull();
    expect(screen.getByText("Figures so far.")).toBeOnTheScreen();
  });

  it("shows only what's spent with Income and Budget off", async () => {
    await withLedger({ tracksBudget: false, budgetPaise: null });
    spend(400_000);
    await renderScreen(Insights);
    expect(screen.getByLabelText(/^Spent, ₹4,000/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Left/)).toBeNull();
  });
});

describe("Cycle history", () => {
  it("shows spending, not savings, with Income off", async () => {
    await withLedger({
      usesCycles: true,
      startDate: "2026-11-14",
      endDate: "2026-12-13",
    });
    spend(400_000);
    await renderScreen(CycleHistoryScreen);
    expect(
      screen.getByLabelText("14 Nov – 13 Dec, in progress. Spent ₹4,000"),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/saved|income/i)).toBeNull();
  });
});

describe("Manage", () => {
  it.each([
    [true, true, "Income & budget", "Income ₹0 · Budget ₹10,000"],
    [true, false, "Income", "Income ₹0"],
    [false, true, "Budget", "Budget ₹10,000"],
  ])(
    "with Income %s and Budget %s has a row for %s",
    async (tracksIncome, tracksBudget, title, caption) => {
      await withLedger({
        tracksIncome,
        tracksBudget,
        budgetPaise: tracksBudget ? 1_000_000 : null,
      });
      await renderScreen(Manage);
      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(screen.getByText(caption)).toBeOnTheScreen();
      // The dates of a ledger with Cycles off are edited with the ledger.
      expect(screen.queryByText("Cycle")).toBeNull();
    },
  );

  it("has no money row with both off", async () => {
    await withLedger({ tracksBudget: false, budgetPaise: null });
    await renderScreen(Manage);
    expect(screen.queryByText(/budget/i)).toBeNull();
    expect(screen.queryByText(/^Income/)).toBeNull();
  });

  it("keeps the Cycle row with Cycles on", async () => {
    await withLedger({ usesCycles: true, endDate: "2026-12-13" });
    await renderScreen(Manage);
    expect(screen.getByText("Cycle")).toBeOnTheScreen();
  });
});

describe("Income & budget settings", () => {
  it("shows only the budget, for the ledger's dates, with Income and Cycles off", async () => {
    await withLedger({});
    await renderScreen(IncomeBudgetSettings);
    // The title; the bottom-sheet mock also renders the closed sheet's.
    expect(
      screen.getAllByRole("heading", { name: "Budget" })[0],
    ).toBeOnTheScreen();
    expect(screen.getAllByText("14 Nov – 20 Nov")[0]).toBeOnTheScreen();
    expect(screen.queryByText("Income")).toBeNull();
    expect(screen.queryByText("Default budget")).toBeNull();
  });

  it("sets a budget without touching the default for new cycles", async () => {
    await withLedger({ endDate: null });
    const before = getDefaultBudget();
    await renderScreen(IncomeBudgetSettings);
    await fireEvent.press(screen.getByRole("button", { name: /^Budget/ }));
    expect(screen.queryByText(/default for future cycles/i)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "5000");
    await fireEvent.press(screen.getByRole("button", { name: /^Save/ }));
    expect(screen.getByText("₹5,000")).toBeOnTheScreen();
    expect(getDefaultBudget()).toBe(before);
  });
});

describe("Income", () => {
  it("drops the cycle picker and the cycle wording with Cycles off", async () => {
    await withLedger({ tracksIncome: true });
    addIncome({ amountPaise: 1_000_000, date: TODAY });
    await renderScreen(IncomeScreen);
    expect(screen.getByText("Total income")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Switch cycle/ })).toBeNull();
    expect(screen.getByText("Add income")).toBeOnTheScreen();
  });

  it("can't add income with Income off", async () => {
    await withLedger({ tracksIncome: false });
    await renderScreen(IncomeScreen);
    expect(screen.queryByText("Add income")).toBeNull();
  });
});

describe("Export", () => {
  it("offers the ledger's one period, and only what it tracks", async () => {
    await withLedger({});
    spend(400_000);
    await renderScreen(ExportScreen);
    expect(screen.getByText("Goa trip")).toBeOnTheScreen();
    expect(screen.getAllByText("14 Nov – 20 Nov")[0]).toBeOnTheScreen();
    expect(screen.queryByText("Change")).toBeNull();
    expect(screen.getByText("₹10,000 budget")).toBeOnTheScreen();
    expect(screen.queryByText(/income/i)).toBeNull();
  });

  it("runs up to today with no end date", async () => {
    await withLedger({ endDate: null });
    spend(400_000);
    await renderScreen(ExportScreen);
    expect(screen.getByText("14 Nov – 16 Nov")).toBeOnTheScreen();
    expect(screen.getByText("No end date · up to today")).toBeOnTheScreen();
  });

  it("has nothing before the ledger starts", async () => {
    await withLedger({ startDate: "2026-11-18" });
    await renderScreen(ExportScreen);
    expect(screen.getByText("Nothing to export yet")).toBeOnTheScreen();
  });

  it("keeps switched-off income and budget out of the PDF", async () => {
    const { raw, id } = await withLedger({ tracksIncome: true });
    addIncome({ amountPaise: 1_000_000, date: TODAY });
    raw.exec(
      `UPDATE ledgers SET tracks_income = 0, tracks_budget = 0 WHERE id = '${id}'`,
    );
    const report = getCycleReport(listCycles()[0].id, TODAY);
    expect(report.summary).toMatchObject({ incomePaise: 0, budgetPaise: null });
    expect(report.statement).toHaveLength(0);
  });
});

describe("Hidden income", () => {
  // Turning Income off hides what was added; none of it may show anywhere.
  it.each(Object.entries(SCREENS))(
    "never shows on %s once Income is off",
    async (_name, Screen) => {
      const { raw, id } = await withLedger({ tracksIncome: true });
      addIncome({ amountPaise: 7_777_700, date: TODAY });
      spend(400_000);
      raw.exec(`UPDATE ledgers SET tracks_income = 0 WHERE id = '${id}'`);
      expect(getLedgerView().tracksIncome).toBe(false);
      await renderScreen(Screen);
      expect(screen.queryByText(/income|saved|savings|77,777/i)).toBeNull();
      expect(screen.queryByLabelText(/income|savings|77,777/i)).toBeNull();
    },
  );
});

describe("With Cycles off", () => {
  it.each(Object.entries(SCREENS))(
    "%s offers no cycle and doesn't mention one",
    async (_name, Screen) => {
      await withLedger({ tracksIncome: true });
      spend(400_000);
      await renderScreen(Screen);
      expect(screen.queryByText(/\bcycles?\b/i)).toBeNull();
      expect(screen.queryByRole("button", { name: /cycle/i })).toBeNull();
    },
  );
});
