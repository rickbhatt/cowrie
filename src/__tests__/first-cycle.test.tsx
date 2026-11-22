import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import FirstCycle from "@/app/first-cycle";
import { getActiveLedger, listCycles, needsFirstCycle } from "@/data";
import { setupData } from "@/data/test-utils";

const mockToday = "2026-11-22";
jest.mock("@/data/today", () => ({ useToday: () => mockToday }));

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

// The native picker: a button that picks `mockPickDate`, standing in for the system picker.
let mockPickDate = new Date(2026, 10, 14, 12);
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

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <FirstCycle />
    </SafeAreaProvider>,
  );
}

const ranges = () =>
  listCycles()
    .map((c) => `${c.startDate}..${c.endDate}`)
    .reverse();

beforeEach(async () => {
  await setupData();
});

describe("First cycle", () => {
  it("suggests a calendar month from today and starts it", async () => {
    await renderScreen();
    expect(needsFirstCycle()).toBe(true);
    expect(screen.getByText("When does your first cycle run?")).toBeTruthy();
    expect(screen.getByText("22 Nov – 21 Dec")).toBeTruthy();
    expect(screen.getByText("Repeats monthly")).toBeTruthy();

    await fireEvent.press(screen.getByText("Continue"));
    expect(needsFirstCycle()).toBe(false);
    expect(ranges()).toEqual(["2026-11-22..2026-12-21"]);
    expect(getActiveLedger().cycleStartDay).toBe(22);
  });

  it("moves the end with an earlier start until the end is picked", async () => {
    await renderScreen();
    mockPickDate = new Date(2026, 10, 14, 12);
    await fireEvent.press(screen.getByLabelText("Date: Today"));
    await fireEvent.press(screen.getByText("Pick a date"));
    expect(screen.getByText("14 Nov – 13 Dec")).toBeTruthy();

    mockPickDate = new Date(2026, 11, 28, 12);
    await fireEvent.press(screen.getByLabelText("Date: Sun, 13 Dec"));
    await fireEvent.press(screen.getByText("Pick a date"));
    expect(screen.getByText("14 Nov – 28 Dec")).toBeTruthy();
    expect(screen.getByText("Repeats every 45 days")).toBeTruthy();

    await fireEvent.press(screen.getByText("Continue"));
    expect(ranges()).toEqual(["2026-11-14..2026-12-28"]);
  });

  it("ends today when the start's month is already over", async () => {
    await renderScreen();
    mockPickDate = new Date(2026, 8, 1, 12);
    await fireEvent.press(screen.getByLabelText("Date: Today"));
    await fireEvent.press(screen.getByText("Pick a date"));
    expect(screen.getByText("1 Sep – 22 Nov")).toBeTruthy();
  });
});
