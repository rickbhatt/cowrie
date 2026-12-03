import { PortalHost } from "@rn-primitives/portal";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Settings from "@/app/(tabs)/settings";
import GoalsScreen from "@/app/goals";
import GoalDetailScreen from "@/app/goals/[id]";
import {
  addExpense,
  addGoal,
  addGoalEntry,
  addIncome,
  getGoal,
  getGoals,
  getGoalsInfoSeen,
  getPinnedGoal,
  listCategories,
  markGoalAchieved,
  markGoalsInfoSeen,
  pinGoal,
  updateGoal,
} from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { useConfettiStore } from "@/stores/confetti.store";
import { useGoalFocusStore } from "@/stores/goal-focus.store";
import { useSnackbarStore } from "@/stores/snackbar.store";

const mockToday = "2026-11-16";
jest.mock("@/data/today", () => ({ useToday: () => mockToday }));

const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useScrollToTop: () => {},
  // The screen is always in front here: run the focus effect like a plain effect.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest
      .requireActual<typeof import("react")>("react")
      .useEffect(effect, [effect]),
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
  // "How goals work" has its own tests below.
  markGoalsInfoSeen();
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

/** The sheet titled `title`: the detail screen mounts several (the mock renders them all). */
const sheet = (title: string) => within(screen.getByTestId(`sheet:${title}`));

/** The detail screen for one goal. */
async function renderGoal(id: string) {
  mockParams = { id };
  await renderScreen(GoalDetailScreen);
}

beforeEach(() => {
  mockNavigate.mockClear();
  mockBack.mockClear();
  useSnackbarStore.setState({ current: null });
});

describe("How goals work", () => {
  it("opens on the first visit only, and again from the (i)", async () => {
    await setupData();
    expect(getGoalsInfoSeen()).toBe(false);
    await renderScreen();

    expect(screen.getByText("How goals work")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Every cycle's savings count toward all your goals. Changing or removing an amount in one goal doesn't touch the others.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Got it"));
    expect(screen.queryByText("Got it")).toBeNull();
    expect(getGoalsInfoSeen()).toBe(true);

    // The (i) brings it back.
    await fireEvent.press(screen.getByLabelText("How goals work"));
    expect(screen.getByText("Got it")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Got it"));

    // Seen: the next visit doesn't open it.
    await screen.unmount();
    await renderScreen();
    expect(screen.queryByText("Got it")).toBeNull();
  });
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
    expect(screen.getByText("By 30 Jun 2027")).toBeOnTheScreen();
  });

  it("shows achieved goals in the Achieved tab", async () => {
    await setup();
    addGoal(PHONE, mockToday);
    const laptop = addGoal(
      { name: "Laptop", icon: "laptop", color: "indigo", targetPaise: 100_00 },
      mockToday,
    );
    markGoalAchieved(laptop, new Date(2026, 7, 14, 12));
    await renderScreen();

    // Opens on Active.
    expect(screen.getByRole("radio", { name: "Active · 1" })).toBeChecked();
    expect(screen.getByText("New phone")).toBeOnTheScreen();
    expect(screen.queryByText("Laptop")).toBeNull();

    await fireEvent.press(screen.getByText("Achieved · 1"));
    expect(screen.getByRole("radio", { name: "Achieved · 1" })).toBeChecked();
    expect(screen.getByText("Laptop")).toBeOnTheScreen();
    expect(screen.getByText("₹0 · Aug 2026")).toBeOnTheScreen();
    expect(screen.getByText("Achieved")).toBeOnTheScreen();
    expect(screen.queryByText("New phone")).toBeNull();
  });

  it("says when a tab has no goals", async () => {
    await setup();
    const laptop = addGoal(
      { name: "Laptop", icon: "laptop", color: "indigo", targetPaise: 100_00 },
      mockToday,
    );
    markGoalAchieved(laptop);
    await renderScreen();

    expect(screen.getByText("No active goals")).toBeOnTheScreen();
    expect(screen.queryByText("No goals yet")).toBeNull();
    await fireEvent.press(screen.getByText("Achieved · 1"));
    expect(screen.getByText("Laptop")).toBeOnTheScreen();
  });

  it("says when nothing is achieved yet", async () => {
    await setup();
    addGoal(PHONE, mockToday);
    await renderScreen();

    await fireEvent.press(screen.getByText("Achieved · 0"));
    expect(screen.getByText("Nothing achieved yet")).toBeOnTheScreen();
  });

  it("shows no tabs without goals", async () => {
    await setup();
    await renderScreen();

    expect(screen.getByText("No goals yet")).toBeOnTheScreen();
    expect(screen.queryByRole("radiogroup")).toBeNull();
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
    await renderGoal(id);

    await fireEvent.press(screen.getByLabelText("Edit goal"));
    expect(screen.getByText("Edit goal")).toBeOnTheScreen();
    expect(screen.getByLabelText("Goal name").props.defaultValue).toBe(
      "New phone",
    );

    await fireEvent.changeText(screen.getByLabelText("Goal name"), "Pixel");
    await fireEvent.press(screen.getByLabelText("Target date: Optional"));
    await fireEvent.press(screen.getByText("Pick a date"));
    expect(screen.getByText("27 Jun 2027")).toBeOnTheScreen();
    // Started in a cycle that has finished: the hint names its start.
    expect(
      screen.getByText(/^Money you'd saved before 25 Sep\./),
    ).toBeOnTheScreen();

    await fireEvent.press(sheet("Edit goal").getByText("Save"));
    expect(getGoal(id, mockToday)?.goal).toMatchObject({
      name: "Pixel",
      targetDate: "2027-06-27",
      countsFrom: "2026-09-25",
    });
  });

  it("removes the target date", async () => {
    await setup();
    const id = addGoal({ ...PHONE, targetDate: "2027-06-30" }, mockToday);
    await renderGoal(id);

    await fireEvent.press(screen.getByLabelText("Edit goal"));
    await fireEvent.press(screen.getByLabelText("Remove target date"));
    expect(screen.getByText("Optional")).toBeOnTheScreen();
    await fireEvent.press(sheet("Edit goal").getByText("Save"));
    expect(getGoal(id, mockToday)?.goal.targetDate).toBeNull();
  });

  it("deletes a goal after confirming", async () => {
    await setup();
    const id = addGoal(PHONE, mockToday);
    pinGoal(id);
    await renderGoal(id);

    await fireEvent.press(screen.getByLabelText("Edit goal"));
    await fireEvent.press(screen.getByLabelText("Delete goal"));
    expect(screen.getByText("Delete New phone?")).toBeOnTheScreen();
    expect(getGoal(id, mockToday)).toBeDefined();

    await fireEvent.press(screen.getByText("Delete"));
    expect(getGoal(id, mockToday)).toBeUndefined();
    expect(useSnackbarStore.getState().current?.message).toBe(
      "New phone deleted",
    );
    // Back to Goals, and it's no longer on Home.
    expect(mockBack).toHaveBeenCalled();
    expect(getPinnedGoal(mockToday)).toBeUndefined();
  });
});

describe("Goal detail", () => {
  /**
   * 25 Sep – 24 Oct saved ₹25,000 (₹30,000 in, ₹5,000 spent); the phone counts from it and
   * had ₹10,000 already saved: ₹35,000 of ₹80,000.
   */
  async function phoneGoal() {
    await setup();
    addIncome({ amountPaise: 30_000_00, date: "2026-09-25" });
    addExpense({
      amountPaise: 5_000_00,
      date: "2026-10-01",
      categoryId: listCategories()[0].id,
      paymentMethod: "upi",
    });
    return addGoal(
      { ...PHONE, countsFrom: "2026-09-25", startingPaise: 10_000_00 },
      mockToday,
    );
  }

  it("opens from the list", async () => {
    const id = await phoneGoal();
    await renderScreen();
    await fireEvent.press(screen.getAllByLabelText(/^New phone,/).at(-1)!);
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: "/goals/[id]",
      params: { id },
    });
  });

  it("shows progress and History, and pins the goal to Home", async () => {
    const id = await phoneGoal();
    const other = addGoal({ ...PHONE, name: "Goa trip" }, mockToday);
    pinGoal(other);
    await renderGoal(id);

    expect(screen.getByText("Target ₹80,000 · no date")).toBeOnTheScreen();
    expect(screen.getByText("₹35,000")).toBeOnTheScreen();
    expect(screen.getByText("43%")).toBeOnTheScreen();
    expect(screen.getByText("₹45,000 to go")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "25 Oct – 24 Nov, In progress, Counts when the cycle ends, ₹0 so far",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText("25 Sep – 24 Oct, Cycle savings, ₹25,000"),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "Starting amount, Already saved as of 25 Sep, ₹10,000",
      ),
    ).toBeOnTheScreen();

    expect(
      screen.getByText("Shows its progress on Home, in place of Goa trip"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Show on Home"));
    expect(getPinnedGoal(mockToday)?.goal.id).toBe(id);
    expect(screen.getByText("Its progress shows on Home")).toBeOnTheScreen();
  });

  it("shows what to save per cycle by the target date, and the average", async () => {
    const id = await phoneGoal();
    // Three cycles end by 24 Jan (the running one included): ₹45,000 ÷ 3.
    updateGoal(id, { targetDate: "2027-01-24" });
    await renderGoal(id);
    expect(screen.getByText("On track")).toBeOnTheScreen();
    expect(
      screen.getByText("Save ₹15,000 per cycle to reach it by 24 Jan 2027."),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("You've saved ₹25,000 a cycle on average."),
    ).toBeOnTheScreen();
  });

  it("shows the pace and the average for a goal without a date", async () => {
    const id = await phoneGoal();
    await renderGoal(id);
    expect(screen.getByText("~2 cycles · Dec 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/per cycle to reach it/)).toBeNull();
    expect(
      screen.getByText("You've saved ₹25,000 a cycle on average."),
    ).toBeOnTheScreen();
  });

  it("offers Mark as achieved once the target is reached, then moves the goal to Achieved", async () => {
    const id = await phoneGoal();
    updateGoal(id, { targetPaise: 30_000_00 });
    await renderGoal(id);

    expect(screen.getByText("116%")).toBeOnTheScreen();
    expect(screen.getByText("₹5,000 over target")).toBeOnTheScreen();
    expect(screen.getByText("You've reached it!")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Done with it? Marking it moves the goal to Achieved, and new cycles stop counting toward it.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Target reached")).toBeNull();

    // Asks first: the money stays in the goal.
    await fireEvent.press(screen.getByText("Mark as achieved"));
    expect(screen.getByText("Mark New phone as achieved?")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "₹35,000 stays in this goal. If you want any of it back in your savings, take it out first. You can reopen the goal later.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Cancel"));
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText("Mark as achieved"));

    jest.useFakeTimers();
    try {
      await fireEvent.press(screen.getByText("Mark achieved"));
      expect(mockBack).toHaveBeenCalled();
      // Marked once the screen has gone, so the list shows the card leave.
      expect(getGoal(id, mockToday)?.achievedOn).toBeNull();
      await act(async () => jest.advanceTimersByTime(400));
    } finally {
      jest.useRealTimers();
    }
    expect(getGoal(id, mockToday)?.goal.achievedAt).toBeInstanceOf(Date);
    expect(useSnackbarStore.getState().current).toMatchObject({
      message: "New phone moved to Achieved",
      tone: "success",
    });
    expect(useConfettiStore.getState().burst?.hue).toBe(PHONE.color);
  });

  it("celebrates a target reached while the goal is open, as the goal on screen", async () => {
    const id = await phoneGoal();
    await renderGoal(id);
    expect(useGoalFocusStore.getState().goalId).toBe(id);
    expect(screen.queryByText("You've reached it!")).toBeNull();

    await act(async () => {
      addGoalEntry(id, { amountPaise: 45_000_00, date: mockToday });
    });
    expect(screen.getByText("100%")).toBeOnTheScreen();
    // The block waits for anything covering the card to slide away, then plays.
    expect(screen.queryByText("You've reached it!")).toBeNull();
    expect(await screen.findByText("You've reached it!")).toBeOnTheScreen();
    expect(screen.getByText("Mark as achieved")).toBeOnTheScreen();
  });

  it("keeps an achieved goal read-only: no Edit, Show on Home, Add money or Take out", async () => {
    const id = await phoneGoal();
    markGoalAchieved(id, new Date(2026, 10, 14, 12));
    await renderGoal(id);
    expect(screen.getByText("₹35,000")).toBeOnTheScreen();
    expect(screen.getByText("Achieved on 14 Nov 2026")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Show on Home")).toBeNull();
    expect(screen.queryByLabelText("Edit goal")).toBeNull();
    expect(screen.queryByText("Add money")).toBeNull();
    expect(screen.queryByText("Take out")).toBeNull();
    expect(
      screen.getByText("What counted toward this goal until it was achieved."),
    ).toBeOnTheScreen();
    // History rows are there, but don't open a sheet.
    const row = screen.getByLabelText(
      "25 Sep – 24 Oct, Cycle savings, ₹25,000",
    );
    expect(row).not.toHaveProp("accessibilityRole", "button");
  });

  it("reopens an achieved goal, which can then take money again", async () => {
    const id = await phoneGoal();
    markGoalAchieved(id);
    await renderGoal(id);

    await fireEvent.press(screen.getByText("Reopen goal"));
    expect(getGoal(id, mockToday)?.achievedOn).toBeNull();
    expect(useSnackbarStore.getState().current).toMatchObject({
      message: "New phone moved back to Active",
      tone: "success",
    });
    expect(screen.getAllByText("Add money")[0]).toBeOnTheScreen();
    expect(screen.getByLabelText("Edit goal")).toBeOnTheScreen();
    expect(screen.getByLabelText("Show on Home")).toBeOnTheScreen();
    expect(screen.queryByText("Reopen goal")).toBeNull();
  });

  it("deletes an achieved goal from the header after confirming", async () => {
    const id = await phoneGoal();
    markGoalAchieved(id);
    await renderGoal(id);

    await fireEvent.press(screen.getByLabelText("Delete goal"));
    expect(screen.getByText("Delete New phone?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Delete"));
    expect(getGoal(id, mockToday)).toBeUndefined();
    expect(mockBack).toHaveBeenCalled();
    expect(useSnackbarStore.getState().current?.message).toBe(
      "New phone deleted",
    );
  });

  it("changes one cycle's amount for this goal, and puts it back", async () => {
    const id = await phoneGoal();
    await renderGoal(id);

    await fireEvent.press(
      screen.getByLabelText("25 Sep – 24 Oct, Cycle savings, ₹25,000"),
    );
    expect(screen.getByText("Counted toward New phone")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Only New phone changes. Your other goals still count ₹25,000.",
      ),
    ).toBeOnTheScreen();
    const cycle = sheet("25 Sep – 24 Oct");
    await fireEvent.changeText(cycle.getByLabelText("Amount"), "0");
    await fireEvent.press(cycle.getByText("Save amount"));
    expect(getGoal(id, mockToday)?.progress.savedPaise).toBe(10_000_00);

    const edited = "25 Sep – 24 Oct, Edited, Cycle saved ₹25,000, ₹0";
    expect(screen.getByLabelText(edited)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(edited));
    await fireEvent.press(screen.getByText("Use ₹25,000"));
    expect(getGoal(id, mockToday)?.progress.savedPaise).toBe(35_000_00);
  });

  it("adds money, won't take out more than is saved, and edits and deletes an entry", async () => {
    const id = await phoneGoal();
    await renderGoal(id);

    const addMoney = () => screen.getAllByText("Add money")[0];
    await fireEvent.press(addMoney());
    const add = sheet("Add money");
    await fireEvent.changeText(add.getByLabelText("Amount"), "5000");
    await fireEvent.changeText(add.getByLabelText("Note"), "Bonus");
    await fireEvent.press(add.getByText("Save"));
    expect(getGoal(id, mockToday)?.deposits).toMatchObject([
      { amountPaise: 5_000_00, date: mockToday, note: "Bonus" },
    ]);
    expect(useSnackbarStore.getState().current?.message).toBe("Money added");

    // Take out has its own button, and its sheet has no switch back to Add money.
    // ₹40,000 is saved.
    await fireEvent.press(screen.getAllByText("Take out")[0]);
    const take = sheet("Take out");
    expect(take.queryByText("Add money")).toBeNull();
    await fireEvent.changeText(take.getByLabelText("Amount"), "50000");
    expect(take.getByText("You can take out up to ₹40,000")).toBeOnTheScreen();
    await fireEvent.press(take.getByText("Save"));
    expect(getGoal(id, mockToday)?.deposits).toHaveLength(1);
    await fireEvent.changeText(take.getByLabelText("Amount"), "2000");
    await fireEvent.press(take.getByText("Save"));
    expect(getGoal(id, mockToday)?.progress.savedPaise).toBe(38_000_00);

    // Edit the bonus, then delete it.
    await fireEvent.press(
      screen.getByLabelText("Bonus, 16 Nov · Added money, +₹5,000"),
    );
    const edit = sheet("Edit entry");
    expect(edit.getByText("Money added · New phone")).toBeOnTheScreen();
    await fireEvent.changeText(edit.getByLabelText("Amount"), "6000");
    await fireEvent.press(edit.getByText("Save changes"));
    expect(getGoal(id, mockToday)?.progress.savedPaise).toBe(39_000_00);

    await fireEvent.press(
      screen.getByLabelText("Bonus, 16 Nov · Added money, +₹6,000"),
    );
    await fireEvent.press(screen.getByLabelText("Delete entry"));
    expect(
      screen.getByText(
        "Bonus · ₹6,000 on 16 Nov will be removed from New phone.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Delete"));
    expect(getGoal(id, mockToday)?.deposits).toMatchObject([
      { amountPaise: -2_000_00, note: null },
    ]);
    expect(useSnackbarStore.getState().current?.message).toBe("Entry deleted");
  });

  it("hides Take out until something is saved", async () => {
    await setup();
    await renderGoal(addGoal(PHONE, mockToday));
    expect(screen.getAllByText("Add money")[0]).toBeOnTheScreen();
    expect(screen.queryByText("Take out")).toBeNull();
  });

  it("shows Goal not found for a goal that's gone", async () => {
    await setup();
    await renderGoal("missing");
    expect(screen.getByText("Goal not found")).toBeOnTheScreen();
  });
});

describe("Settings › Goals", () => {
  it("sums up the goals and opens the list", async () => {
    await setup();
    await renderScreen(Settings);
    expect(screen.getByText("No goals yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Goals"));
    expect(mockNavigate).toHaveBeenLastCalledWith("/goals");
  });

  it("counts active and achieved goals", async () => {
    await setup();
    addGoal(PHONE, mockToday);
    markGoalAchieved(addGoal(PHONE, mockToday));
    await renderScreen(Settings);
    expect(screen.getByText("1 active · 1 achieved")).toBeOnTheScreen();
  });
});
