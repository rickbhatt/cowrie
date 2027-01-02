import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Badge } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ListRow } from "@/components/ui/list-row";
import { clampProgress, ProgressBar } from "@/components/ui/progress-bar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SnackbarHost } from "@/components/ui/snackbar";
import { useSheetUpHold } from "@/stores/open-sheets.store";
import { showSnackbar, useSnackbarStore } from "@/stores/snackbar.store";

// Gesture handler installs worklet bindings on import, which Jest can't run; ChipRow only
// needs its ScrollView.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

// pressto's worklets don't run under reanimated's Jest mock; render its pressables plainly.
jest.mock("@/components/ui/button", () => {
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Plain = (props: Record<string, unknown>) => <Pressable {...props} />;
  return {
    StyledPressableScale: Plain,
    StyledPressableOpacity: Plain,
    Button: ({
      children,
      onPress,
    }: {
      children: React.ReactNode;
      onPress?: () => void;
    }) => (
      <Pressable onPress={onPress}>
        {typeof children === "string" ? <Text>{children}</Text> : children}
      </Pressable>
    ),
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe("clampProgress", () => {
  it.each([
    [0.4, 0.4],
    [-1, 0],
    [1.5, 1],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
  ])("%p → %p", (input, expected) => {
    expect(clampProgress(input)).toBe(expected);
  });
});

describe("ProgressBar", () => {
  it("reports a clamped percentage", async () => {
    await render(<ProgressBar value={1.3} accessibilityLabel="Budget" />);
    expect(screen.getByLabelText("Budget")).toHaveAccessibilityValue({
      now: 100,
    });
  });
});

describe("ListRow", () => {
  it("renders title, subtitle and amount, and presses", async () => {
    const onPress = jest.fn();
    await render(
      <ListRow
        title="Swiggy order"
        subtitle="Food & Dining · UPI"
        amount="₹420"
        onPress={onPress}
      />,
    );
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Swiggy order, Food & Dining · UPI, ₹420",
      }),
    );
    expect(onPress).toHaveBeenCalled();
  });
});

describe("SegmentedControl", () => {
  it("marks the selected option and reports a new pick", async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        options={[
          { value: "amount", label: "Amount" },
          { value: "percent", label: "% of income" },
        ]}
        value="amount"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("radio", { name: "Amount" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Amount" }));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "% of income" }));
    expect(onChange).toHaveBeenCalledWith("percent");
  });
});

describe("Badge and EmptyState", () => {
  it("renders their copy", async () => {
    await render(
      <>
        <Badge tone="success">On track for ₹27,800</Badge>
        <EmptyState
          title="Nothing spent this cycle"
          description="Expenses show up here."
        />
      </>,
    );
    expect(screen.getByText("On track for ₹27,800")).toBeOnTheScreen();
    expect(screen.getByText("Nothing spent this cycle")).toBeOnTheScreen();
  });
});

describe("SnackbarHost", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useSnackbarStore.setState({ current: null });
  });
  afterEach(() => jest.useRealTimers());

  it("shows the snackbar, runs Undo, and times out after 5 s", async () => {
    const onUndo = jest.fn();
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <SnackbarHost bottom={0} />
      </SafeAreaProvider>,
    );

    await act(async () => {
      showSnackbar({
        message: "Expense deleted",
        actionLabel: "Undo",
        onAction: onUndo,
      });
    });
    expect(screen.getByText("Expense deleted")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Undo"));
    expect(onUndo).toHaveBeenCalledTimes(1);

    await act(async () => {
      showSnackbar({ message: "Restored" });
    });
    await act(async () => jest.advanceTimersByTime(4999));
    expect(useSnackbarStore.getState().current?.message).toBe("Restored");
    await act(async () => jest.advanceTimersByTime(1));
    expect(useSnackbarStore.getState().current).toBeNull();
  });

  it("goes to the top while a sheet is up, and back once it closes", async () => {
    function FakeSheet({ up }: { up: boolean }) {
      useSheetUpHold(up);
      return null;
    }
    const tree = (up: boolean) => (
      <SafeAreaProvider initialMetrics={METRICS}>
        <SnackbarHost bottom={90} />
        <FakeSheet up={up} />
      </SafeAreaProvider>
    );
    /** The host's own view: the only one around the snackbar placed from an edge. */
    const placed = () => {
      let node = screen.getByRole("alert").parent;
      while (node) {
        const style = StyleSheet.flatten(node.props.style) ?? {};
        if ("top" in style || "bottom" in style) {
          return { top: style.top, bottom: style.bottom };
        }
        node = node.parent;
      }
      return null;
    };
    const { rerender } = await render(tree(false));
    await act(async () => {
      showSnackbar({ message: "Code copied" });
    });
    expect(placed()).toEqual({ top: undefined, bottom: 90 });
    await rerender(tree(true));
    expect(placed()).toEqual({
      top: METRICS.insets.top + 8,
      bottom: undefined,
    });
    await rerender(tree(false));
    expect(placed()).toEqual({ top: undefined, bottom: 90 });
  });
});
