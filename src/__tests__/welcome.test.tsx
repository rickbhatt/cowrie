import { router } from "expo-router";
import { Text } from "react-native";
import {
  act,
  fireEvent,
  renderRouter,
  screen,
} from "expo-router/testing-library";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { redirectSystemPath } from "@/app/+native-intent";
import FirstCycle from "@/app/first-cycle";
import Welcome from "@/app/welcome";
import { AppStack } from "@/components/navigation/app-stack";
import { needsFirstCycle } from "@/data";
import { coverCycles, setupData } from "@/data/test-utils";
import { inviteLink } from "@/domain/invites";

const mockToday = "2026-11-22";
jest.mock("@/data/today", () => ({ useToday: () => mockToday }));

// Tapped-notification routing isn't under test (and pulls in expo-notifications).
jest.mock("@/lib/notifications", () => ({ useNotificationRouting: jest.fn() }));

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

/** The app's real stack and onboarding screens, with Home standing in for the tabs. */
async function renderApp(initialUrl = "/") {
  return renderRouter(
    {
      _layout: () => (
        <SafeAreaProvider initialMetrics={METRICS}>
          <AppStack />
        </SafeAreaProvider>
      ),
      welcome: Welcome,
      "first-cycle": FirstCycle,
      "(tabs)/index": () => <Text>Home</Text>,
      "join/[code]": () => <Text>Join preview</Text>,
    },
    { initialUrl },
  );
}

const next = () =>
  fireEvent.press(screen.getByRole("button", { name: "Next" }));

beforeEach(async () => {
  await setupData();
});

describe("Welcome", () => {
  it("opens first on a fresh install", async () => {
    const app = await renderApp();
    expect(app.getPathname()).toBe("/welcome");
    expect(screen.getByText("Every rupee, in one tap")).toBeTruthy();
    expect(screen.getByLabelText("Page 1 of 5")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
  });

  it("steps through the slides with Next, then Get started opens the first cycle", async () => {
    const app = await renderApp();
    for (let page = 2; page <= 5; page++) {
      await next();
      expect(screen.getByLabelText(`Page ${page} of 5`)).toBeTruthy();
    }
    // The last slide: no Skip, and Get started in place of Next.
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Get started" }));
    expect(app.getPathname()).toBe("/first-cycle");
    expect(screen.getByText("When does your first cycle run?")).toBeTruthy();
  });

  it("skips straight to the first cycle", async () => {
    const app = await renderApp();
    await next();
    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));
    expect(app.getPathname()).toBe("/first-cycle");
  });

  it("goes on to Home once the first cycle starts, and never comes back", async () => {
    const app = await renderApp();
    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));
    await fireEvent.press(screen.getByText("Continue"));
    expect(needsFirstCycle()).toBe(false);
    expect(app.getPathname()).toBe("/");
    expect(screen.getByText("Home")).toBeTruthy();

    // Cast: the generated route types (.expo/types) list /welcome only after Metro runs.
    await act(async () => router.push("/welcome" as never));
    expect(app.getPathname()).toBe("/");
    expect(screen.queryByText("Every rupee, in one tap")).toBeNull();
  });

  it("keeps the invite link that launched the app until setup is done", async () => {
    const route = redirectSystemPath({ path: inviteLink("K7M4QX") });
    const app = await renderApp(route ?? "/");
    expect(app.getPathname()).toBe("/welcome");
    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));
    await fireEvent.press(screen.getByText("Continue"));
    expect(app.getPathname()).toBe("/join/K7M4QX");
    // Closing it lands on Home, and it's opened only once.
    await act(async () => router.back());
    expect(app.getPathname()).toBe("/");
  });

  it("stays put when an invite link is tapped during setup, and opens it after", async () => {
    const app = await renderApp();
    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));
    await act(async () => {
      expect(redirectSystemPath({ path: inviteLink("K7M4QX") })).toBeNull();
    });
    expect(app.getPathname()).toBe("/first-cycle");
    await fireEvent.press(screen.getByText("Continue"));
    expect(app.getPathname()).toBe("/join/K7M4QX");
  });

  it("leaves an invite link to the router once set up", async () => {
    coverCycles(mockToday);
    const app = await renderApp();
    await act(async () => {
      expect(redirectSystemPath({ path: inviteLink("K7M4QX") })).toBe(
        "/join/K7M4QX",
      );
    });
    expect(app.getPathname()).toBe("/"); // not opened a second time from here
  });

  it("is unreachable once a cycle exists", async () => {
    coverCycles(mockToday);
    const app = await renderApp("/welcome");
    expect(app.getPathname()).toBe("/");
    expect(screen.getByText("Home")).toBeTruthy();
    expect(screen.queryByText("Every rupee, in one tap")).toBeNull();
  });
});
