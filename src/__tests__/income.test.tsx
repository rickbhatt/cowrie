import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { PortalHost } from "@rn-primitives/portal";
import { SafeAreaProvider } from "react-native-safe-area-context";

import IncomeScreen from "@/app/income";
import { DeleteIncomeDialog } from "@/components/income/income-actions";
import { addIncome, ensureCycles, listCycles, listIncomes } from "@/data";
import { setupData } from "@/data/test-utils";
import { useCyclePickerStore } from "@/stores/cycle-picker.store";
import { useDeleteIncomeStore } from "@/stores/delete-income.store";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";
import { useSelectedCycleStore } from "@/stores/selected-cycle.store";
import { useSnackbarStore } from "@/stores/snackbar.store";

const TODAY = "2026-11-16";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockCanGoBack = true;
jest.mock("expo-router", () => ({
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

// The menu measures its trigger before opening, which never happens under Jest: render each
// row's ⋯ and its items inline instead.
jest.mock("@/components/ui/dropdown-menu", () => {
  const { Pressable } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Pass = ({ children }: { children: React.ReactNode }) => <>{children}</>;
  return {
    DropdownMenu: Pass,
    DropdownMenuContent: Pass,
    DropdownMenuTrigger: (props: Record<string, unknown>) => (
      <Pressable accessibilityRole="button" {...props} />
    ),
    DropdownMenuItem: ({
      variant: _variant,
      ...props
    }: Record<string, unknown>) => (
      <Pressable accessibilityRole="menuitem" {...props} />
    ),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Monthly cycles from the 25th: 25 Sep – 24 Oct, then 25 Oct – 24 Nov (current). */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  ensureCycles("2026-10-01");
  ensureCycles(TODAY);
  return data;
}

async function renderIncome() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <IncomeScreen />
      <DeleteIncomeDialog />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

/** Row titles, top to bottom (from each row's ⋯ label). */
const rowTitles = () =>
  screen
    .getAllByLabelText(/^More options for /)
    .map((node) =>
      (node.props.accessibilityLabel as string).replace(
        "More options for ",
        "",
      ),
    );

beforeEach(() => {
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack = true;
  useEntrySheetStore.getState().hide();
  useDeleteIncomeStore.getState().dismiss();
  useSelectedCycleStore.setState({ cycleId: null });
  useCyclePickerStore.setState({ open: false });
  useSnackbarStore.setState({ current: null });
});

describe("Income", () => {
  it("lists the cycle's incomes oldest first under their total", async () => {
    await setup();
    addIncome({
      amountPaise: 150_000,
      date: "2026-11-09",
      note: "Amazon refund",
    });
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25", note: "Salary" });
    addIncome({ amountPaise: 450_000, date: "2026-11-02" });
    addIncome({ amountPaise: 999_900, date: "2026-10-20" }); // previous cycle
    await renderIncome();

    expect(screen.getByText("25 Oct – 24 Nov")).toBeOnTheScreen();
    expect(screen.getByText("Total income this cycle")).toBeOnTheScreen();
    expect(screen.getByText("₹46,000")).toBeOnTheScreen();
    expect(screen.getByText("3 entries")).toBeOnTheScreen();
    expect(rowTitles()).toEqual(["Salary", "Income", "Amazon refund"]);
    expect(screen.getByText("+₹40,000")).toBeOnTheScreen();
    expect(screen.getByText("2 Nov")).toBeOnTheScreen();
    // No income types.
    expect(screen.queryByText(/Additional/)).toBeNull();
  });

  it("shows the empty state and adds today's income", async () => {
    await setup();
    await renderIncome();

    expect(screen.getByText("No income added")).toBeOnTheScreen();
    expect(screen.getByText(/^Income is the baseline/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Add income"));
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      prefill: null,
    });
  });

  it("adds a finished cycle's missed income on its first day", async () => {
    await setup();
    const previous = listCycles().find((c) => c.startDate === "2026-09-25")!;
    useSelectedCycleStore.setState({ cycleId: previous.id });
    await renderIncome();

    expect(screen.getByText("25 Sep – 24 Oct")).toBeOnTheScreen();
    expect(screen.getByText(/^No income was added/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Add income"));
    expect(useEntrySheetStore.getState().prefill).toEqual({
      date: "2026-09-25",
    });
  });

  it("edits and deletes from a row's menu", async () => {
    await setup();
    const id = addIncome({
      amountPaise: 4_000_000,
      date: "2026-10-25",
      note: "Salary",
    });
    await renderIncome();

    await fireEvent.press(screen.getByText("Edit"));
    expect(useEntrySheetStore.getState()).toMatchObject({
      open: "income",
      editIncomeId: id,
    });

    await fireEvent.press(screen.getAllByText("Delete")[0]);
    expect(screen.getByText("Delete this income?")).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByText("Delete").at(-1)!);
    expect(listIncomes()).toHaveLength(0);
    expect(useSnackbarStore.getState().current?.message).toBe("Income deleted");
    expect(await screen.findByText("No income added")).toBeOnTheScreen();
  });

  it("opens the cycle picker and goes back", async () => {
    await setup();
    await renderIncome();

    await fireEvent.press(
      screen.getByLabelText("Switch cycle. 25 Oct – 24 Nov"),
    );
    expect(useCyclePickerStore.getState().open).toBe(true);

    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockBack).toHaveBeenCalled();

    mockCanGoBack = false;
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("updates live when income is added elsewhere", async () => {
    await setup();
    await renderIncome();
    await act(async () => {
      addIncome({ amountPaise: 100_000, date: TODAY });
    });
    expect(screen.getByText("1 entry")).toBeOnTheScreen();
    expect(screen.getByText("₹1,000")).toBeOnTheScreen();
  });
});
