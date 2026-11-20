import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  addExpense,
  addIncome,
  ensureCycles,
  getCycleForDate,
  listCategories,
  listCycles,
} from "@/data";
import { setupData } from "@/data/test-utils";
import {
  openCyclePicker,
  useCyclePickerStore,
} from "@/stores/cycle-picker.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";

import { CyclePickerSheet } from "./cycle-picker-sheet";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: () => false,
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

/** Cycle start day 25: eight cycles from 25 Mar – 24 Apr to 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-04-01");
  ensureCycles(TODAY);
  return data;
}

async function renderPicker(props: { onViewAll?: () => void } = {}) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <CyclePickerSheet {...props} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  useSelectedCycleStore.setState({ cycleId: null });
  useCyclePickerStore.setState({ open: false });
});

describe("CyclePickerSheet", () => {
  it("lists the latest six cycles, newest first, with the current one marked", async () => {
    await setup();
    const [food] = listCategories().map((c) => c.id);
    addIncome({ amountPaise: 4_600_000, date: "2026-10-25" });
    addExpense({
      amountPaise: 1_840_000,
      date: "2026-11-15",
      categoryId: food!,
      paymentMethod: "upi",
    });
    await renderPicker();

    expect(screen.getByText("Choose cycle")).toBeTruthy();
    expect(screen.getByText("Starts on the 25th · newest first")).toBeTruthy();

    const rows = screen.getAllByRole("radio");
    expect(rows).toHaveLength(6);
    expect(rows[0]!.props.accessibilityLabel).toBe(
      "25 Oct – 24 Nov, current cycle. Spent ₹18,400 · 40% of income",
    );
    expect(rows[5]!.props.accessibilityLabel).toBe(
      "25 May – 24 Jun. Spent ₹0 · No income",
    );
    expect(screen.getAllByText("Current")).toHaveLength(1);
    // Nothing picked yet, so the current cycle is selected.
    expect(rows.map((r) => r.props.accessibilityState.checked)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("selects a past cycle and closes", async () => {
    await setup();
    await renderPicker();
    await act(async () => openCyclePicker());

    await fireEvent.press(screen.getByLabelText(/^25 Sep – 24 Oct/));

    const september = getCycleForDate("2026-10-01")!;
    expect(useSelectedCycleStore.getState().cycleId).toBe(september.id);
    expect(useCyclePickerStore.getState().open).toBe(false);
    expect(
      screen.getByLabelText(/^25 Sep – 24 Oct/).props.accessibilityState,
    ).toEqual({ checked: true });
  });

  it("goes back to following today when the current cycle is picked", async () => {
    await setup();
    const september = listCycles()[1]!;
    useSelectedCycleStore.setState({ cycleId: september.id });
    await renderPicker();

    await fireEvent.press(screen.getByLabelText(/^25 Oct – 24 Nov/));
    expect(useSelectedCycleStore.getState().cycleId).toBeNull();
  });

  it("shows View all cycles only with somewhere to go", async () => {
    await setup();
    const onViewAll = jest.fn();
    await renderPicker({ onViewAll });

    await fireEvent.press(screen.getByText("View all cycles"));
    expect(onViewAll).toHaveBeenCalled();

    screen.unmount();
    await renderPicker();
    expect(screen.queryByText("View all cycles")).toBeNull();
  });
});
