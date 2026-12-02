import { PortalHost } from "@rn-primitives/portal";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Settings from "@/app/(tabs)/settings";
import GoalsScreen from "@/app/goals";
import {
  addGoal,
  addIncome,
  getGoal,
  getGoals,
  markGoalAchieved,
  pinGoal,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useSnackbarStore } from "@/stores/snackbar.store";

const mockToday = "2026-11-16";
jest.mock("@/data/today", () => ({ useToday: () => mockToday }));

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useScrollToTop: () => {},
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

jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  usePanGesture: () => ({}),
}));

// The native picker: a button that picks 27 Jun 2027, standing in for the system picker.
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
        onPress={() => onValueChange({}, new Date(2027, 5, 27, 12))}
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

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-10-01");
  coverCycles(mockToday);
  return data;
}

async function renderScreen(Screen: () => React.ReactNode = GoalsScreen) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

const PHONE = {
  name: "New phone",
  icon: "phone",
  color: "pink",
  targetPaise: 80_000_00,
} as const;

/** The sheet's action (the empty screen has an Add goal button too). */
const sheetAddButton = () => screen.getAllByText("Add goal").at(-1)!;

beforeEach(() => {
  mockPush.mockClear();
  useSnackbarStore.setState({ current: null });
});

describe("Goals list", () => {
  it("shows the empty state, and adds a goal from the sheet", async () => {
    await setup();
    await renderScreen();
    expect(screen.getByText("No goals yet")).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText("Add goal"));
    expect(screen.getByText("New goal")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Delete goal")).toBeNull();
    // No cycle to pick: the goal counts from the running one, earlier savings go in
    // Already saved.
    expect(screen.queryByText("Count from")).toBeNull();
    expect(
      screen.getByText(/^Money you'd saved before this cycle\./),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Goal name").props.autoFocus).toBe(true);

    // Needs a name and a target.
    await fireEvent.changeText(screen.getByLabelText("Goal name"), "Goa trip");
    await fireEvent.press(sheetAddButton());
    expect(getGoals(mockToday)).toHaveLength(0);

    await fireEvent.changeText(screen.getByLabelText("Target"), "40000");
    await fireEvent.changeText(screen.getByLabelText("Already saved"), "5000");
    await fireEvent.press(screen.getByLabelText("Plane"));
    await fireEvent.press(screen.getByLabelText("Cyan"));
    await fireEvent.press(sheetAddButton());

    const [goal] = getGoals(mockToday).map((view) => view.goal);
    expect(goal).toMatchObject({
      name: "Goa trip",
      icon: "plane",
      color: "cyan",
      targetPaise: 40_000_00,
      startingPaise: 5_000_00,
      targetDate: null,
      countsFrom: "2026-10-25",
    });
    expect(useSnackbarStore.getState().current?.message).toBe("Goa trip added");
    expect(screen.getByText("Active · 1")).toBeOnTheScreen();
    expect(screen.getByText("12%")).toBeOnTheScreen();
    expect(screen.getByText("No target date")).toBeOnTheScreen();
  });

  it("shows each active goal's progress and status, the pinned one marked", async () => {
    await setup();
    // 25 Sep – 24 Oct saved ₹30,000; it counts toward a goal counting from then.
    addIncome({ amountPaise: 30_000_00, date: "2026-09-25" });
    const phone = addGoal({ ...PHONE, countsFrom: "2026-09-25" }, mockToday);
    addGoal(
      {
        name: "Emergency fund",
        icon: "sack",
        color: "teal",
        targetPaise: 1_50_000_00,
        targetDate: "2027-06-30",
      },
      mockToday,
    );
    pinGoal(phone);
    await renderScreen();

    expect(screen.getByText("Active · 2")).toBeOnTheScreen();
    expect(screen.getByText("On Home")).toBeOnTheScreen();
    expect(screen.getByText("37%")).toBeOnTheScreen();
    expect(screen.getByText("₹30,000")).toBeOnTheScreen();
    // ₹50,000 left at ₹30,000 a cycle: the running cycle and one more.
    expect(screen.getByText("~2 cycles · Dec 2026")).toBeOnTheScreen();
    expect(screen.getByText("By Jun 2027")).toBeOnTheScreen();
  });

  it("lists achieved goals in their own section", async () => {
    await setup();
    const laptop = addGoal(
      { name: "Laptop", icon: "laptop", color: "indigo", targetPaise: 100_00 },
      mockToday,
    );
    markGoalAchieved(laptop, new Date(2026, 7, 14, 12));
    await renderScreen();

    // The section label and the row's pill.
    expect(screen.getAllByText("Achieved")).toHaveLength(2);
    expect(screen.getByText("Laptop")).toBeOnTheScreen();
    expect(screen.getByText("₹0 · Aug 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/^Active/)).toBeNull();
    expect(screen.queryByText("No goals yet")).toBeNull();
  });

  it("moves a goal down with the screen reader's action", async () => {
    await setup();
    const phone = addGoal(PHONE, mockToday);
    const trip = addGoal({ ...PHONE, name: "Goa trip" }, mockToday);
    await renderScreen();

    const [first] = screen.getAllByLabelText(/^New phone,/);
    await fireEvent(first, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(getGoals(mockToday).map((view) => view.goal.id)).toEqual([
      trip,
      phone,
    ]);
  });
});

describe("Goal sheet", () => {
  it("edits a goal's name and target date, keeping the cycle it counts from", async () => {
    await setup();
    const id = addGoal({ ...PHONE, countsFrom: "2026-09-25" }, mockToday);
    await renderScreen();

    await fireEvent.press(screen.getAllByLabelText(/^New phone,/).at(-1)!);
    expect(screen.getByText("Edit goal")).toBeOnTheScreen();
    expect(screen.getByLabelText("Goal name").props.defaultValue).toBe("New phone");

    await fireEvent.changeText(screen.getByLabelText("Goal name"), "Pixel");
    await fireEvent.press(screen.getByLabelText("Target date: Optional"));
    await fireEvent.press(screen.getByText("Pick a date"));
    expect(screen.getByText("27 Jun 2027")).toBeOnTheScreen();
    // Started in a cycle that has finished: the hint names its start.
    expect(
      screen.getByText(/^Money you'd saved before 25 Sep\./),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Save"));
    expect(getGoal(id, mockToday)?.goal).toMatchObject({
      name: "Pixel",
      targetDate: "2027-06-27",
      countsFrom: "2026-09-25",
    });
  });

  it("removes the target date", async () => {
    await setup();
    const id = addGoal({ ...PHONE, targetDate: "2027-06-30" }, mockToday);
    await renderScreen();

    await fireEvent.press(screen.getAllByLabelText(/^New phone,/).at(-1)!);
    await fireEvent.press(screen.getByLabelText("Remove target date"));
    expect(screen.getByText("Optional")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Save"));
    expect(getGoal(id, mockToday)?.goal.targetDate).toBeNull();
  });

  it("deletes a goal after confirming", async () => {
    await setup();
    const id = addGoal(PHONE, mockToday);
    await renderScreen();

    await fireEvent.press(screen.getAllByLabelText(/^New phone,/).at(-1)!);
    await fireEvent.press(screen.getByLabelText("Delete goal"));
    expect(screen.getByText("Delete New phone?")).toBeOnTheScreen();
    expect(getGoal(id, mockToday)).toBeDefined();

    await fireEvent.press(screen.getByText("Delete"));
    expect(getGoal(id, mockToday)).toBeUndefined();
    expect(useSnackbarStore.getState().current?.message).toBe(
      "New phone deleted",
    );
  });
});

describe("Settings › Goals", () => {
  it("sums up the goals and opens the list", async () => {
    await setup();
    await renderScreen(Settings);
    expect(screen.getByText("No goals yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Goals"));
    expect(mockPush).toHaveBeenLastCalledWith("/goals");
  });

  it("counts active and achieved goals", async () => {
    await setup();
    addGoal(PHONE, mockToday);
    markGoalAchieved(addGoal(PHONE, mockToday));
    await renderScreen(Settings);
    expect(screen.getByText("1 active · 1 achieved")).toBeOnTheScreen();
  });
});
