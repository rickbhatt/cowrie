import { PortalHost } from "@rn-primitives/portal";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import LedgerScreen from "@/app/ledgers/[id]";
import Ledgers from "@/app/ledgers/index";
import { createLedger, listLedgers, startFirstCycle } from "@/data";
import { setupData } from "@/data/test-utils";
import { useSnackbarStore } from "@/stores/snackbar.store";
import type { LedgerInput } from "@/types";

const TODAY = "2026-12-05";
jest.mock("@/data/today", () => ({ useToday: () => "2026-12-05" }));

const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockId = "new";
jest.mock("expo-router", () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ id: mockId }),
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
let mockPickDate = new Date(2026, 11, 12, 12);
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
  KeyboardAwareScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  KeyboardStickyView: ({ children }: { children: React.ReactNode }) => children,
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

const TRIP: LedgerInput = {
  name: "Goa trip",
  icon: "plane",
  color: "blue",
  usesCycles: false,
  tracksIncome: false,
  tracksBudget: true,
  startDate: "2026-12-03",
  endDate: "2026-12-09",
  budgetPaise: 60_000_00,
};
const FLAT: LedgerInput = {
  ...TRIP,
  name: "Flat 4B",
  icon: "home",
  usesCycles: true,
  startDate: "2026-11-30",
  endDate: "2026-12-29",
};

/** Personal on 14 Nov – 13 Dec, today 5 Dec. */
async function setup() {
  const data = await setupData();
  startFirstCycle({ startDate: "2026-11-14", endDate: "2026-12-13" }, TODAY);
  return data;
}

async function renderScreen(Screen: () => React.ReactNode, id = "new") {
  mockId = id;
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

const find = (name: string) =>
  listLedgers(TODAY).find((l) => l.ledger.name === name);
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const flip = (name: string) =>
  fireEvent.press(screen.getByRole("switch", { name }));
/** `onChangeText` runs as a transition: let it land. */
const type = (label: string, text: string) =>
  act(async () => {
    await fireEvent.changeText(screen.getByLabelText(label), text);
  });

beforeEach(() => {
  mockNavigate.mockClear();
  mockBack.mockClear();
  useSnackbarStore.setState({ current: null });
});

describe("Ledgers", () => {
  it("lists every ledger, marks the active one, and opens them", async () => {
    await setup();
    const id = createLedger(TRIP, TODAY);
    await renderScreen(Ledgers);

    expect(screen.getAllByText("Active")).toHaveLength(1);
    await press(
      "Personal, Active, Only on this phone · Cycles, income, budget",
    );
    await press("Goa trip, Not shared · 3 Dec – 9 Dec · Budget");
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: "/ledgers/[id]",
      params: { id },
    });
    await press("New ledger");
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: "/ledgers/[id]",
      params: { id: "new" },
    });
  });
});

describe("New ledger", () => {
  it("creates a ledger with one period and a budget", async () => {
    await setup();
    await renderScreen(LedgerScreen);

    expect(
      screen.getByRole("button", { name: "Create ledger" }),
    ).toBeDisabled();
    await type("Ledger name", "Goa trip");
    await press("End (optional): No end");
    await fireEvent.press(screen.getByText("Pick a date"));
    await type("Budget amount", "60000");
    await press("Create ledger");

    expect(find("Goa trip")).toMatchObject({
      isActive: false,
      ledger: { usesCycles: false, tracksIncome: false, tracksBudget: true },
      period: {
        startDate: TODAY,
        endDate: "2026-12-12",
        budgetPaise: 60_000_00,
      },
    });
    expect(mockBack).toHaveBeenCalled();
    expect(useSnackbarStore.getState().current?.message).toBe(
      "Goa trip created",
    );
  });

  it("asks for a first cycle with an end once Cycles is on", async () => {
    await setup();
    await renderScreen(LedgerScreen);
    await type("Ledger name", "Flat");
    await flip("Cycles");

    expect(screen.getByLabelText("End: 4 Jan")).toBeOnTheScreen();
    expect(screen.getByText(/^First cycle 5 Dec – 4 Jan/)).toBeOnTheScreen();
    expect(screen.queryByLabelText("Remove the end date")).toBeNull();
    await press("Create ledger");
    expect(find("Flat")).toMatchObject({
      ledger: { usesCycles: true, cycleStartDay: 5 },
      period: { startDate: TODAY, endDate: "2027-01-04", budgetPaise: null },
    });
  });
});

describe("Edit ledger", () => {
  it("asks before turning Cycles off, and saves only with the button", async () => {
    await setup();
    const id = createLedger(FLAT, TODAY);
    await renderScreen(LedgerScreen, id);

    expect(
      screen.getByText("Repeats monthly · now 30 Nov – 29 Dec"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Dates and budget")).toBeNull();
    await flip("Cycles");
    expect(screen.getByText("Turn off cycles?")).toBeOnTheScreen();
    await press("Cancel");
    expect(screen.getByRole("switch", { name: "Cycles" })).toBeChecked();

    await flip("Cycles");
    await press("Turn off");
    expect(screen.getByRole("switch", { name: "Cycles" })).not.toBeChecked();
    expect(find("Flat 4B")?.ledger.usesCycles).toBe(true);
    await press("Remove the end date");
    await press("Save changes");
    expect(find("Flat 4B")).toMatchObject({
      ledger: { usesCycles: false },
      period: {
        startDate: "2026-11-30",
        endDate: null,
        budgetPaise: 60_000_00,
      },
    });
  });

  it("keeps a hidden budget when Budget is turned off", async () => {
    await setup();
    await renderScreen(LedgerScreen, createLedger(TRIP, TODAY));
    await flip("Budget");
    expect(screen.queryByLabelText("Budget amount")).toBeNull();
    await press("Save changes");
    expect(find("Goa trip")).toMatchObject({
      ledger: { tracksBudget: false },
      period: { budgetPaise: 60_000_00 },
    });
  });

  it("won't start cycles before the period does", async () => {
    await setup();
    const id = createLedger(
      { ...TRIP, startDate: "2026-12-20", endDate: null },
      TODAY,
    );
    await renderScreen(LedgerScreen, id);
    await flip("Cycles");
    expect(screen.getByRole("switch", { name: "Cycles" })).not.toBeChecked();
    expect(useSnackbarStore.getState().current?.message).toBe(
      "Cycles can't start before 20 Dec",
    );
  });

  it("deletes after a confirmation", async () => {
    await setup();
    await renderScreen(LedgerScreen, createLedger(TRIP, TODAY));
    await press("Delete ledger");
    expect(screen.getByText("Delete Goa trip?")).toBeOnTheScreen();
    expect(find("Goa trip")).toBeDefined();
    await press("Delete");
    expect(find("Goa trip")).toBeUndefined();
    expect(screen.queryByText("Ledger not found")).toBeNull();
    expect(mockBack).toHaveBeenCalled();
  });

  it("never offers to delete Personal", async () => {
    const { ledgerId } = await setup();
    await renderScreen(LedgerScreen, ledgerId);
    expect(
      screen.getByText("Personal stays on this phone.", { exact: false }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Delete ledger" })).toBeNull();
  });
});
