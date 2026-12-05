import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { getSeenAnnouncements, markAnnouncementsSeen } from "@/data";
import { setupData } from "@/data/test-utils";
import { OverlayHold } from "@/lib/overlays";

import { AnnouncementSheet } from "./announcement-sheet";
import { ANNOUNCEMENTS } from "./content";

let mockFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockFocused }));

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

// The mock renders a sheet's content whether it's up or not; `present` says when it went up.
const mockPresent = jest.fn();
jest.mock("@gorhom/bottom-sheet", () => {
  const mock = jest.requireActual("@gorhom/bottom-sheet/mock");
  class BottomSheetModal extends mock.BottomSheetModal {
    present() {
      mockPresent();
    }
  }
  return { ...mock, BottomSheetModal };
});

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

const HELP = ANNOUNCEMENTS.find((a) => a.id === "help-and-tips")!;

const tree = (other?: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <AnnouncementSheet />
    {other}
  </SafeAreaProvider>
);

const renderSheet = (other?: ReactNode) => render(tree(other));

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
  mockPresent.mockClear();
  mockFocused = true;
});

afterEach(() => jest.useRealTimers());

describe("AnnouncementSheet", () => {
  it("comes up with what's unseen, and only Got it closes it", async () => {
    await setupData();
    await renderSheet();
    expect(mockPresent).not.toHaveBeenCalled();

    await wait(1600);
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { name: HELP.title })).toBeOnTheScreen();
    expect(screen.getByText(HELP.points[0]!)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Got it" }));
    expect(getSeenAnnouncements()).toEqual(["help-and-tips"]);

    await wait(5000);
    expect(mockPresent).toHaveBeenCalledTimes(1);
  });

  it("shows nothing once everything is seen", async () => {
    await setupData();
    markAnnouncementsSeen(ANNOUNCEMENTS.map((a) => a.id));
    await renderSheet();
    await wait(5000);
    expect(mockPresent).not.toHaveBeenCalled();
  });

  it("waits while another sheet or dialog is up", async () => {
    await setupData();
    await renderSheet(
      <>
        <OverlayHold />
        <Text>busy</Text>
      </>,
    );
    await wait(5000);
    expect(mockPresent).not.toHaveBeenCalled();
  });

  it("waits until Home is on screen", async () => {
    await setupData();
    mockFocused = false;
    const view = await renderSheet();
    await wait(5000);
    expect(mockPresent).not.toHaveBeenCalled();

    mockFocused = true;
    await view.rerender(tree());
    await wait(1600);
    expect(mockPresent).toHaveBeenCalledTimes(1);
  });
});
