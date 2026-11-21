import { fireEvent, render, screen } from "@testing-library/react-native";
import type { BottomTabBarProps } from "expo-router/tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { triggerHaptic } from "@/lib/haptics";
import { useEntrySheetStore } from "@/stores/entry-sheet.store";

import { TabBar } from "./tab-bar";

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
  insets: { top: 0, left: 0, right: 0, bottom: 34 },
};

const ROUTES = [
  { key: "index-k", name: "index", title: "Home" },
  { key: "expenses-k", name: "expenses", title: "Expenses" },
  { key: "insights-k", name: "insights", title: "Insights" },
  { key: "settings-k", name: "settings", title: "Settings" },
];

function setup(index = 0, defaultPrevented = false) {
  const emit = jest.fn(() => ({ defaultPrevented }));
  const navigateToTab = jest.fn();
  const props = {
    state: { index, routes: ROUTES.map(({ key, name }) => ({ key, name })) },
    descriptors: Object.fromEntries(
      ROUTES.map((r) => [r.key, { options: { title: r.title } }]),
    ),
    emitter: { emit },
    navigateToTab,
    insets: METRICS.insets,
  } as unknown as BottomTabBarProps;
  return { props, emit, navigateToTab };
}

async function renderBar(props: BottomTabBarProps) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TabBar {...props} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.mocked(triggerHaptic).mockClear();
  useEntrySheetStore.setState({ open: null });
});

describe("TabBar", () => {
  it("shows the four tabs around the Add button, with the active one selected", async () => {
    await renderBar(setup(1).props);

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual([
      "Home",
      "Expenses",
      "Insights",
      "Settings",
    ]);
    expect(screen.getByRole("tab", { name: "Expenses" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Home" })).not.toBeSelected();
    expect(
      screen.getByRole("button", { name: "Add expense" }),
    ).toBeOnTheScreen();
  });

  it("navigates to a tab that isn't focused", async () => {
    const { props, emit, navigateToTab } = setup(0);
    await renderBar(props);

    await fireEvent.press(screen.getByRole("tab", { name: "Insights" }));

    expect(triggerHaptic).toHaveBeenCalledWith("light");
    expect(emit).toHaveBeenCalledWith({
      type: "tabPress",
      target: "insights-k",
      canPreventDefault: true,
    });
    expect(navigateToTab).toHaveBeenCalledWith("insights-k");
  });

  it("doesn't navigate on the focused tab", async () => {
    const { props, emit, navigateToTab } = setup(0);
    await renderBar(props);
    await fireEvent.press(screen.getByRole("tab", { name: "Home" }));
    expect(emit).toHaveBeenCalled();
    expect(triggerHaptic).not.toHaveBeenCalled();
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it("doesn't navigate when a listener prevents the press", async () => {
    const { props, navigateToTab } = setup(0, true);
    await renderBar(props);
    await fireEvent.press(screen.getByRole("tab", { name: "Settings" }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });
});

describe("Add button", () => {
  it("one tap opens the Add expense sheet with a medium haptic", async () => {
    await renderBar(setup().props);
    const add = screen.getByRole("button", { name: "Add expense" });

    await fireEvent(add, "pressIn");
    await fireEvent.press(add);

    expect(triggerHaptic).toHaveBeenCalledWith("medium");
    expect(useEntrySheetStore.getState().open).toBe("expense");
  });
});
