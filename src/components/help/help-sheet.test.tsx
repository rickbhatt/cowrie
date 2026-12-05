import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useHelpStore } from "@/stores/help.store";

import { HELP_SCREENS } from "./content";
import { HelpSheet } from "./help-sheet";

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

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function open(show: () => void) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <HelpSheet />
    </SafeAreaProvider>,
  );
  await act(async () => show());
}

const heading = (name: string) => screen.queryByRole("heading", { name });

afterEach(() => useHelpStore.setState(useHelpStore.getInitialState()));

describe("HelpSheet", () => {
  it("lists every screen, opens one and goes Back to the list", async () => {
    await open(() => useHelpStore.getState().showList());

    for (const { title } of Object.values(HELP_SCREENS)) {
      expect(screen.getByRole("button", { name: title })).toBeOnTheScreen();
    }
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Goals" }));
    expect(heading("Goals")).toBeOnTheScreen();
    for (const topic of HELP_SCREENS.goals.topics) {
      expect(screen.getByText(topic.body)).toBeOnTheScreen();
    }

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(heading("Help & tips")).toBeOnTheScreen();
  });

  it("opens straight on a screen's help, with no Back", async () => {
    await open(() => useHelpStore.getState().showScreen("home"));

    expect(heading("Home")).toBeOnTheScreen();
    expect(
      screen.getByText(HELP_SCREENS.home.topics[0].body),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("closes from its close button", async () => {
    await open(() => useHelpStore.getState().showList());
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(useHelpStore.getState().open).toBe(false);
  });
});
