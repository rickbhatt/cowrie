import { PortalHost } from "@rn-primitives/portal";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Manage from "@/app/(tabs)/manage";
import Settings from "@/app/(tabs)/manage/settings";
import AboutSettings from "@/app/settings/about";
import AppearanceSettings from "@/app/settings/appearance";
import CategorySettings from "@/app/settings/categories";
import CycleSettings from "@/app/settings/cycle";
import IncomeBudgetSettings from "@/app/settings/income-budget";
import {
  changeCycleEnd,
  addIncome,
  getDefaultBudget,
  getThemePreference,
  listCategories,
  listCycles,
  setCycleBudget,
  setDefaultBudget,
  updateCategory,
  getCycleForDate,
} from "@/data";
import { readCycleCloseNotice, readShakeForHelp } from "@/data/settings";
import { coverCycles, setupData } from "@/data/test-utils";
import { useHelpStore } from "@/stores/help.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { useSnackbarStore } from "@/stores/snackbar.store";

let mockToday = "2026-11-16";
jest.mock("@/data/today", () => ({ useToday: () => mockToday }));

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

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-10-01");
  coverCycles(mockToday);
  return data;
}

/** Turns the `dark_mode` flag on, which shows Settings → Appearance. */
function enableDarkMode(data: Awaited<ReturnType<typeof setupData>>) {
  data.raw.exec(
    "INSERT OR REPLACE INTO settings (key, value) VALUES ('dark_mode', 'true')",
  );
}

async function renderScreen(Screen: () => React.ReactNode = Manage) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockToday = "2026-11-16";
  mockNavigate.mockClear();
  mockBack.mockClear();
  useSelectedCycleStore.setState({ cycleId: null });
  useSnackbarStore.setState({ current: null });
});

describe("Manage", () => {
  it("sums up each section", async () => {
    await setup();
    setCycleBudget(getCycleForDate(mockToday)!.id, 3_000_000);
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    await renderScreen();

    expect(screen.getByRole("heading", { name: "Manage" })).toBeOnTheScreen();
    expect(
      screen.getByText("25 Oct – 24 Nov · Repeats monthly"),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Income ₹46,000 · Budget ₹30,000"),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(`${listCategories().length} categories`),
    ).toBeOnTheScreen();
    expect(screen.getByText("Personal · Only you")).toBeOnTheScreen();
    expect(screen.queryByText(/salary/i)).toBeNull();
    // App settings sit behind the gear, not on this list.
    expect(screen.queryByText("Backup & restore")).toBeNull();
    expect(screen.queryByText("About")).toBeNull();
  });

  it("opens each section's screen, and Settings from the gear", async () => {
    await setup();
    await renderScreen();

    for (const [title, href] of [
      ["Ledgers", "/ledgers"],
      ["Cycle", "/settings/cycle"],
      ["Income & budget", "/settings/income-budget"],
      ["Categories", "/settings/categories"],
    ]) {
      await fireEvent.press(screen.getByText(title));
      expect(mockNavigate).toHaveBeenLastCalledWith(href);
    }
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
    expect(mockNavigate).toHaveBeenLastCalledWith("/manage/settings");
  });
});

describe("Settings", () => {
  it("sums up backup, appearance and the version", async () => {
    enableDarkMode(await setup());
    await renderScreen(Settings);

    expect(screen.getByRole("heading", { name: "Settings" })).toBeOnTheScreen();
    expect(screen.getByText("Back up to Google Drive")).toBeOnTheScreen();
    expect(screen.getByText("System")).toBeOnTheScreen();
    expect(screen.getByText("v1.0.0")).toBeOnTheScreen();
    expect(screen.queryByText("Cycle")).toBeNull();
  });

  it("groups the rows into Preferences, Account & backup and Support", async () => {
    await setup();
    await renderScreen(Settings);

    for (const name of ["Preferences", "Account & backup", "Support"]) {
      expect(screen.getByRole("heading", { name })).toBeOnTheScreen();
    }
  });

  it("opens each row's screen and goes back to Manage", async () => {
    enableDarkMode(await setup());
    await renderScreen(Settings);

    for (const [title, href] of [
      ["Appearance", "/settings/appearance"],
      ["Backup & restore", "/settings/backup"],
      ["Feedback", "/settings/feedback"],
      ["About", "/settings/about"],
    ]) {
      await fireEvent.press(screen.getByText(title));
      expect(mockNavigate).toHaveBeenLastCalledWith(href);
    }
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("turns the cycle-end summary notification off and on", async () => {
    const { db } = await setup();
    await renderScreen(Settings);
    const toggle = () =>
      screen.getByRole("switch", { name: "Cycle-end summary" });

    expect(toggle()).toBeChecked();
    await fireEvent.press(toggle());
    expect(toggle()).not.toBeChecked();
    expect(readCycleCloseNotice(db)).toBe(false);
    await fireEvent.press(toggle());
    expect(readCycleCloseNotice(db)).toBe(true);
  });

  it("turns Shake for help off and on", async () => {
    const { db } = await setup();
    await renderScreen(Settings);
    const toggle = () => screen.getByRole("switch", { name: "Shake for help" });

    expect(toggle()).toBeChecked();
    await fireEvent.press(toggle());
    expect(toggle()).not.toBeChecked();
    expect(readShakeForHelp(db)).toBe(false);
    await fireEvent.press(toggle());
    expect(readShakeForHelp(db)).toBe(true);
  });

  it("opens the help sheet's list from Help & tips", async () => {
    await setup();
    await renderScreen(Settings);

    await fireEvent.press(screen.getByText("Help & tips"));
    expect(useHelpStore.getState()).toMatchObject({
      open: true,
      screen: null,
      fromList: true,
    });
  });

  it("hides Appearance while the dark_mode flag is off", async () => {
    const data = await setup();
    data.raw.exec(
      "INSERT OR REPLACE INTO settings (key, value) VALUES ('dark_mode', 'false')",
    );
    await renderScreen(Settings);

    expect(screen.getByText("Backup & restore")).toBeOnTheScreen();
    expect(screen.queryByText("Appearance")).toBeNull();
  });
});

describe("Cycle settings", () => {
  it("shows this cycle, how it repeats, and links to the history", async () => {
    await setup();
    await renderScreen(CycleSettings);

    expect(screen.getByText("This cycle · 25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("Monthly")).toBeOnTheScreen();
    expect(screen.getByText("2 cycles")).toBeOnTheScreen();
    expect(screen.queryByText("Start new cycle today")).toBeNull();
    expect(screen.queryByText(/salary|start day/i)).toBeNull();
    await fireEvent.press(screen.getByText("Cycle history"));
    expect(mockNavigate).toHaveBeenCalledWith("/cycles");

    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockBack).toHaveBeenCalled();
  });

  it("shows a day count once the cycle isn't a calendar month", async () => {
    await setup();
    changeCycleEnd("2026-11-27", mockToday);
    await renderScreen(CycleSettings);

    expect(screen.getByText("This cycle · 25 Oct – 27 Nov")).toBeOnTheScreen();
    expect(screen.getByText("Every 34 days")).toBeOnTheScreen();
  });
});

describe("Cycle end date sheet", () => {
  async function pickEnd(date: Date) {
    mockPickDate = date;
    await fireEvent.press(screen.getByText("Change end date"));
    await fireEvent.press(screen.getByLabelText(/^Date: /));
    await fireEvent.press(screen.getByText("Pick a date"));
  }

  it("shows this cycle's end and the next cycle", async () => {
    await setup();
    await renderScreen(CycleSettings);

    expect(screen.getByText("24 Nov")).toBeOnTheScreen();
    expect(screen.getByLabelText("Date: Tue, 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("25 Nov – 24 Dec")).toBeOnTheScreen();
    expect(screen.getByText("Repeats monthly")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Later cycles repeat this range. Past cycles keep their dates.",
      ),
    ).toBeOnTheScreen();
  });

  it("moves the end and previews the next cycle repeating the new range", async () => {
    await setup();
    await renderScreen(CycleSettings);

    await pickEnd(new Date(2026, 10, 27, 12));
    expect(screen.getByLabelText("Date: Fri, 27 Nov")).toBeOnTheScreen();
    expect(screen.getByText("25 Oct – 27 Nov")).toBeOnTheScreen();
    expect(screen.getByText("28 Nov – 31 Dec")).toBeOnTheScreen();
    expect(screen.getByText("Repeats every 34 days")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Save"));
    const cycles = listCycles();
    expect(cycles[0]).toMatchObject({
      startDate: "2026-10-25",
      endDate: "2026-11-27",
    });
    expect(cycles[1]).toMatchObject({
      startDate: "2026-09-25",
      endDate: "2026-10-24",
    });
    expect(useSnackbarStore.getState().current?.message).toBe("Cycle updated");
    expect(screen.getByText("Every 34 days")).toBeOnTheScreen();
  });

  it("ends early: a new cycle starts today with the range from before", async () => {
    await setup();
    await renderScreen(CycleSettings);

    await pickEnd(new Date(2026, 10, 15, 12));
    expect(screen.getByLabelText("Date: Yesterday")).toBeOnTheScreen();
    expect(screen.getByText("25 Oct – 15 Nov")).toBeOnTheScreen();
    expect(screen.getByText("16 Nov – 15 Dec")).toBeOnTheScreen();
    expect(screen.getByText("Repeats monthly")).toBeOnTheScreen();
    expect(screen.getByText(/a new one starts today/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Save"));
    expect(getCycleForDate(mockToday)).toMatchObject({
      startDate: "2026-11-16",
      endDate: "2026-12-15",
    });
    expect(getCycleForDate("2026-11-15")).toMatchObject({
      startDate: "2026-10-25",
      endDate: "2026-11-15",
    });
    expect(listCycles()).toHaveLength(3);
  });

  it("keeps Save disabled until the end changes", async () => {
    await setup();
    const before = listCycles();
    await renderScreen(CycleSettings);

    await fireEvent.press(screen.getByText("Change end date"));
    expect(screen.getByText("Save")).toBeDisabled();
    await fireEvent.press(screen.getByText("Save"));
    expect(listCycles()).toEqual(before);
    expect(useSnackbarStore.getState().current).toBeNull();
  });
});

describe("Income & budget settings", () => {
  it("shows this cycle's income and budget and the default budget", async () => {
    await setup();
    setDefaultBudget(3_000_000);
    setCycleBudget(getCycleForDate(mockToday)!.id, 2_500_000);
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    await renderScreen(IncomeBudgetSettings);

    expect(screen.getByText("This cycle · 25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("₹46,000")).toBeOnTheScreen();
    expect(screen.getByText("₹25,000")).toBeOnTheScreen();
    expect(screen.getByText("₹30,000")).toBeOnTheScreen();
  });

  it("shows Not set without budgets", async () => {
    await setup();
    await renderScreen(IncomeBudgetSettings);
    expect(screen.getAllByText("Not set")).toHaveLength(2);
  });

  it("opens this cycle's income", async () => {
    await setup();
    useSelectedCycleStore.setState({ cycleId: listCycles().at(-1)!.id });
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Income, ₹0"));
    expect(useSelectedCycleStore.getState().cycleId).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith("/income");
  });
});

describe("Set budget sheet", () => {
  const thisCycle = () => getCycleForDate(mockToday)!;

  it("sets this cycle's budget and makes it the default", async () => {
    await setup();
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Budget, Not set"));
    expect(screen.getByText("25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("₹0 spent")).toBeOnTheScreen();
    expect(screen.getByText(/soft ceiling/)).toBeOnTheScreen();
    const asDefault = screen.getByRole("switch", {
      name: "Use as default for future cycles",
    });
    expect(asDefault).toBeChecked();
    expect(screen.getByText("Save budget")).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "30000");
    expect(screen.getByText(/^₹0 spent · on track/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Save budget"));

    expect(thisCycle().budgetPaise).toBe(3_000_000);
    expect(getDefaultBudget()).toBe(3_000_000);
    expect(useSnackbarStore.getState().current?.message).toBe("Budget saved");
    expect(screen.getAllByText("₹30,000")).toHaveLength(2);
  });

  it("leaves the default alone with the toggle off", async () => {
    await setup();
    setDefaultBudget(3_000_000);
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Budget, Not set"));
    // A cycle without a budget starts from the default.
    expect(screen.getByLabelText("Budget amount")).toHaveDisplayValue("30,000");
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "25000");
    await fireEvent.press(
      screen.getByRole("switch", { name: "Use as default for future cycles" }),
    );
    await fireEvent.press(screen.getByText("Save budget"));

    expect(thisCycle().budgetPaise).toBe(2_500_000);
    expect(getDefaultBudget()).toBe(3_000_000);
  });

  it("removes the budget when the amount is cleared", async () => {
    await setup();
    setDefaultBudget(3_000_000);
    setCycleBudget(thisCycle().id, 2_500_000);
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Budget, ₹25,000"));
    expect(
      screen.getByRole("switch", { name: "Use as default for future cycles" }),
    ).not.toBeChecked();
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "");
    await fireEvent.press(screen.getByText("Remove budget"));

    expect(thisCycle().budgetPaise).toBeNull();
    expect(getDefaultBudget()).toBe(3_000_000);
    expect(useSnackbarStore.getState().current?.message).toBe("Budget removed");
  });

  it("sets the default budget on its own", async () => {
    await setup();
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Default budget, Not set"));
    expect(screen.getByText("For new cycles")).toBeOnTheScreen();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByText(/spent/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Budget amount"), "40000");
    await fireEvent.press(screen.getByText("Save budget"));

    expect(getDefaultBudget()).toBe(4_000_000);
    expect(thisCycle().budgetPaise).toBeNull();
  });

  it("saves nothing when nothing changed", async () => {
    await setup();
    setDefaultBudget(3_000_000);
    setCycleBudget(thisCycle().id, 3_000_000);
    await renderScreen(IncomeBudgetSettings);

    await fireEvent.press(screen.getByLabelText("Budget, ₹30,000"));
    await fireEvent.press(screen.getByText("Save budget"));
    expect(useSnackbarStore.getState().current).toBeNull();
  });
});

describe("Category settings", () => {
  it("lists the categories and marks hidden ones", async () => {
    await setup();
    const [first] = listCategories();
    updateCategory(first.id, { isHidden: true });
    await renderScreen(CategorySettings);

    for (const category of listCategories()) {
      expect(screen.getByText(category.name)).toBeOnTheScreen();
    }
    expect(screen.getAllByText("Hidden from the add sheet")).toHaveLength(1);
  });
});

describe("Appearance settings", () => {
  it("saves the theme", async () => {
    await setup();
    await renderScreen(AppearanceSettings);

    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
    expect(getThemePreference()).toBe("dark");
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "System" })).not.toBeChecked();
  });
});

describe("About", () => {
  it("shows the version and where the data lives", async () => {
    await setup();
    await renderScreen(AboutSettings);
    expect(screen.getByText("v1.0.0")).toBeOnTheScreen();
    expect(screen.getByText("Stored on this device")).toBeOnTheScreen();
  });
});
