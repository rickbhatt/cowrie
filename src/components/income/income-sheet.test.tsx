import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { PortalHost } from "@rn-primitives/portal";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  addIncome,
  createLedger,
  deleteIncome,
  getIncome,
  listIncomes,
  setActiveLedger,
} from "@/data";
import type { LedgerInput } from "@/types";
import { setupData } from "@/data/test-utils";
import { useDeleteIncomeStore } from "@/stores/delete-income.store";
import {
  openAddIncome,
  openEditIncome,
  useEntrySheetStore,
} from "@/stores/entry-sheet.store";
import { shownText } from "@/lib/native-text.testing";
import { useSnackbarStore } from "@/stores/snackbar.store";

import { DeleteIncomeDialog } from "./income-actions";
import { IncomeSheet } from "./income-sheet";

jest.mock("@/data/today", () => ({ useToday: () => "2026-11-16" }));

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

// The native picker: a button that picks 10 Nov, standing in for the dialog.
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
        onPress={() => onValueChange({}, new Date(2026, 10, 10, 12))}
      >
        <Text>Pick 10 Nov</Text>
      </Pressable>
    ),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderSheet() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <IncomeSheet />
      <DeleteIncomeDialog />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  useEntrySheetStore.getState().hide();
  useDeleteIncomeStore.getState().dismiss();
  useSnackbarStore.setState({ current: null });
});

describe("IncomeSheet: add", () => {
  it("saves an amount, date and note, and closes", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddIncome());

    expect(screen.getByText("Add income")).toBeTruthy();
    expect(screen.queryByText("Salary")).toBeNull(); // no income type
    await fireEvent.press(screen.getByText("Save income"));
    expect(listIncomes()).toHaveLength(0);

    await fireEvent.changeText(screen.getByLabelText("Amount"), "4500");
    await fireEvent.press(screen.getByLabelText("Date: Today · Mon, 16 Nov"));
    await fireEvent.press(screen.getByText("Pick 10 Nov"));
    expect(screen.getByLabelText("Date: Tue, 10 Nov")).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText("Note"),
      "Freelance logo design",
    );
    await fireEvent.press(screen.getByText("Save income"));

    expect(listIncomes()).toEqual([
      expect.objectContaining({
        amountPaise: 450_000,
        date: "2026-11-10",
        note: "Freelance logo design",
      }),
    ]);
    // The button turns into a check first, then the sheet closes.
    expect(screen.getByLabelText("Saved")).toBeTruthy();
    expect(useEntrySheetStore.getState().open).not.toBeNull();
    await waitFor(() => expect(useEntrySheetStore.getState().open).toBeNull());
    expect(useSnackbarStore.getState().current?.message).toBe("Income added");
  });

  it("opens pre-filled from Home's prompt and saves in one tap", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddIncome({ amountPaise: 4_000_000 }));

    await fireEvent.press(screen.getByText("Save income"));
    expect(listIncomes()).toEqual([
      expect.objectContaining({
        amountPaise: 4_000_000,
        date: "2026-11-16",
        note: null,
      }),
    ]);
  });

  it("starts on a pre-filled date (a finished cycle's first day)", async () => {
    await setupData();
    await renderSheet();
    await act(async () => openAddIncome({ date: "2026-10-25" }));
    expect(screen.getByLabelText("Date: Sun, 25 Oct")).toBeTruthy();
  });
});

describe("IncomeSheet: edit", () => {
  it("opens on the income and saves changes", async () => {
    await setupData();
    const id = addIncome({
      amountPaise: 4_000_000,
      date: "2026-11-14",
      note: "Salary",
    });
    await renderSheet();
    await act(async () => openEditIncome(id));

    expect(screen.getByText("Edit income")).toBeTruthy();
    expect(screen.getByLabelText("Date: Sat, 14 Nov")).toBeTruthy();
    expect(shownText(screen.getByLabelText("Note"))).toBe("Salary");

    await fireEvent.changeText(screen.getByLabelText("Amount"), "42000");
    await fireEvent.changeText(screen.getByLabelText("Note"), "");
    await fireEvent.press(screen.getByText("Save changes"));

    expect(getIncome(id)).toMatchObject({ amountPaise: 4_200_000, note: null });
    // The button turns into a check first, then the sheet closes.
    expect(screen.getByLabelText("Saved")).toBeTruthy();
    expect(useEntrySheetStore.getState().open).not.toBeNull();
    await waitFor(() => expect(useEntrySheetStore.getState().open).toBeNull());
    expect(useSnackbarStore.getState().current?.message).toBe("Changes saved");
  });

  it("deletes after confirming, then closes", async () => {
    await setupData();
    const id = addIncome({ amountPaise: 150_000, date: "2026-11-09" });
    await renderSheet();
    await act(async () => openEditIncome(id));

    await fireEvent.press(screen.getByLabelText("Delete income"));
    expect(screen.getByText("Delete this income?")).toBeTruthy();
    expect(
      screen.getByText(
        "Income · ₹1,500 on Mon, 9 Nov will be removed from this cycle.",
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText("Delete"));

    expect(listIncomes()).toHaveLength(0);
    expect(getIncome(id)?.deletedAt).toBeTruthy();
    expect(useEntrySheetStore.getState().open).toBeNull();
    expect(useSnackbarStore.getState().current?.message).toBe("Income deleted");
  });
});

const trip = (input: Partial<LedgerInput> = {}) =>
  createLedger(
    {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: true,
      tracksBudget: true,
      startDate: "2026-11-10",
      endDate: null,
      budgetPaise: null,
      ...input,
    },
    "2026-11-16",
  );

describe("IncomeSheet: ledger chip", () => {
  it("adds to the picked ledger; ledgers with Income off aren't offered", async () => {
    await setupData();
    const id = trip();
    trip({ name: "Flat", tracksIncome: false });
    await renderSheet();
    await act(async () => openAddIncome());
    await fireEvent.changeText(screen.getByLabelText("Amount"), "900");
    await fireEvent.press(screen.getByLabelText("Ledger: Personal. Change"));
    expect(screen.getByText("Add to")).toBeTruthy();
    expect(screen.queryByLabelText(/^Flat/)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Goa trip/));
    await fireEvent.press(screen.getByText("Save income"));

    expect(listIncomes()).toHaveLength(0);
    setActiveLedger(id, "2026-11-16");
    expect(listIncomes()).toMatchObject([{ amountPaise: 90_000 }]);
  });

  it("stays on an ended ledger when opened for its dates", async () => {
    await setupData();
    setActiveLedger(trip({ endDate: "2026-11-12" }), "2026-11-16");
    await renderSheet();
    await act(async () => openAddIncome({ date: "2026-11-10" }));
    expect(screen.getByLabelText("Ledger: Goa trip. Change")).toBeTruthy();
  });

  it("moves an edited income", async () => {
    await setupData();
    const tripId = trip();
    const id = addIncome({ amountPaise: 5000, date: "2026-11-16" });
    await renderSheet();
    await act(async () => openEditIncome(id));
    await fireEvent.press(screen.getByLabelText("Ledger: Personal. Change"));
    await fireEvent.press(screen.getByLabelText(/^Goa trip/));
    await fireEvent.press(screen.getByText("Save changes"));
    expect(getIncome(id)?.ledgerId).toBe(tripId);
    await waitFor(() =>
      expect(useSnackbarStore.getState().current?.message).toBe(
        "Moved to Goa trip",
      ),
    );
  });
});

describe("IncomeSheet: the income goes away while it's open", () => {
  it.each([false, true])(
    "closes and says so (delete dialog open: %s)",
    async (confirming) => {
      await setupData();
      const id = addIncome({ amountPaise: 150_000, date: "2026-11-09" });
      await renderSheet();
      await act(async () => openEditIncome(id));
      if (confirming) {
        await fireEvent.press(screen.getByLabelText("Delete income"));
        expect(screen.getByText("Delete this income?")).toBeTruthy();
      }

      await act(async () => deleteIncome(id));
      expect(screen.queryByText("Delete this income?")).toBeNull();
      expect(useEntrySheetStore.getState().open).toBeNull();
      expect(useSnackbarStore.getState().current?.message).toBe(
        "This income was removed",
      );
    },
  );
});
