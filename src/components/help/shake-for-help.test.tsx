import { act, render, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { useOverlayHold } from "@/lib/overlays";
import { useHelpStore } from "@/stores/help.store";

import { ShakeForHelp } from "./shake-for-help";

type Reading = { x: number; y: number; z: number; timestamp: number };

let mockListener: ((reading: Reading) => void) | null = null;
const mockRemove = jest.fn(() => {
  mockListener = null;
});
jest.mock("expo-sensors", () => ({
  Accelerometer: {
    isAvailableAsync: () => Promise.resolve(true),
    setUpdateInterval: jest.fn(),
    addListener: (listener: (reading: Reading) => void) => {
      mockListener = listener;
      return { remove: mockRemove };
    },
  },
}));

let mockSegments = ["(tabs)", "expenses"];
jest.mock("expo-router", () => ({ useSegments: () => mockSegments }));

let mockEnabled = true;
jest.mock("@/data", () => ({ useShakeForHelp: () => mockEnabled }));

let mockKeyboardVisible = false;
jest.mock("react-native-keyboard-controller", () => ({
  KeyboardController: { isVisible: () => mockKeyboardVisible },
}));

jest.mock("@/lib/haptics", () => ({ triggerHaptic: jest.fn() }));

let appStateChange: ((state: AppStateStatus) => void) | null = null;
jest
  .spyOn(AppState, "addEventListener")
  .mockImplementation((_type, handler) => {
    appStateChange = handler as (state: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });

// Jest's AppState has no current state; the app starts in the foreground.
Object.defineProperty(AppState, "currentState", {
  value: "active",
  configurable: true,
});

let clock = 0;
/** A second of firm side-to-side swings, a reading every 65 ms: a shake. */
async function shake() {
  await act(() => {
    for (let i = 0; i < 16; i++) {
      clock += 65;
      mockListener?.({ x: i % 2 ? -1.5 : 1.5, y: 1, z: 0, timestamp: clock / 1000 });
    }
  });
  clock += 5000; // a pause, so the next shake starts a fresh run
}

async function renderListener() {
  const view = await render(<ShakeForHelp />);
  await act(async () => {}); // isAvailableAsync
  return view;
}

beforeEach(() => {
  mockSegments = ["(tabs)", "expenses"];
  mockEnabled = true;
  mockKeyboardVisible = false;
  mockListener = null;
  useHelpStore.setState({ open: false, screen: null, fromList: false });
});

describe("ShakeForHelp", () => {
  it("opens the help for the screen on top", async () => {
    await renderListener();
    await shake();
    expect(useHelpStore.getState()).toMatchObject({
      open: true,
      screen: "expenses",
      fromList: false,
    });
  });

  it("does nothing on a screen without help", async () => {
    mockSegments = ["settings", "about"];
    await renderListener();
    await shake();
    expect(useHelpStore.getState().open).toBe(false);
  });

  it("does nothing while a sheet, dialog or menu is open", async () => {
    await renderListener();
    const overlay = await renderHook(() => useOverlayHold());
    await shake();
    expect(useHelpStore.getState().open).toBe(false);
    await overlay.unmount();
    await shake();
    expect(useHelpStore.getState().open).toBe(true);
  });

  it("does nothing while the keyboard is up", async () => {
    mockKeyboardVisible = true;
    await renderListener();
    await shake();
    expect(useHelpStore.getState().open).toBe(false);
  });

  it("leaves help that's already open alone", async () => {
    useHelpStore.setState({ open: true, screen: null, fromList: true });
    await renderListener();
    await shake();
    expect(useHelpStore.getState()).toMatchObject({
      screen: null,
      fromList: true,
    });
  });

  it("doesn't listen while the switch is off", async () => {
    mockEnabled = false;
    await renderListener();
    expect(mockListener).toBeNull();
  });

  it("stops listening in the background and starts again on return", async () => {
    await renderListener();
    expect(mockListener).not.toBeNull();
    await act(() => appStateChange?.("background"));
    expect(mockListener).toBeNull();
    await act(() => appStateChange?.("active"));
    await act(async () => {});
    expect(mockListener).not.toBeNull();
  });
});
