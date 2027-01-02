import { PortalHost } from "@rn-primitives/portal";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import JoinPreview from "@/app/join/[code]";
import JoinCode from "@/app/join/index";
import LedgerScreen from "@/app/ledgers/[id]";
import { MembershipNotices } from "@/components/ledgers/membership-notices";
import {
  createLedger,
  listLedgers,
  setSyncServer,
  shareLedger,
  startFirstCycle,
  syncNow,
} from "@/data";
import { adoptLocalUser } from "@/data/account";
import { createTestSyncServer } from "@/data/test-sync-server";
import { setupData } from "@/data/test-utils";
import { useSnackbarStore } from "@/stores/snackbar.store";
import type { WireRow } from "@/types";

const TODAY = "2026-12-05";
jest.mock("@/data/today", () => ({ useToday: () => "2026-12-05" }));
jest.mock("@/lib/sentry", () => ({ reportError: jest.fn() }));
jest.mock("@/lib/screen-free", () => ({ screenIsFree: () => true }));

const mockCopy = jest.fn(async (_text: string) => true);
jest.mock("expo-clipboard", () => ({
  setStringAsync: (text: string) => mockCopy(text),
}));

const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    back: mockBack,
    replace: jest.fn(),
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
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

jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  usePanGesture: () => ({}),
}));

jest.mock("@expo/ui/community/datetime-picker", () => ({
  DateTimePicker: () => null,
}));

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

jest.mock("react-native-keyboard-controller", () => ({
  KeyboardAwareScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  KeyboardStickyView: ({ children }: { children: React.ReactNode }) => children,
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

let server: ReturnType<typeof createTestSyncServer>;

/** Asha's phone, signed in unless told otherwise. */
async function setup({ signedIn = true } = {}) {
  const data = await setupData();
  startFirstCycle({ startDate: "2026-11-14", endDate: "2026-12-13" }, TODAY);
  server = createTestSyncServer();
  setSyncServer(server.as("asha"));
  if (signedIn) {
    data.db.transaction((tx) => adoptLocalUser(tx, "asha", "Asha Rao"));
  }
  return data;
}

const newTrip = () =>
  createLedger(
    {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      startDate: "2026-12-03",
      endDate: "2026-12-09",
      budgetPaise: 60_000_00,
    },
    TODAY,
  );

/** Asha's ledger with Rohan in it, synced. */
async function sharedTrip() {
  const id = newTrip();
  shareLedger(id);
  await syncNow();
  server.as("Rohan Das");
  server.addMember(id, "Rohan Das");
  await syncNow();
  return id;
}

/** Priya's ledger on the server, and the code that joins it. */
async function priyasTrip() {
  const now = "2026-12-01T00:00:00.000Z";
  const priya = server.as("Priya");
  const row: WireRow = {
    id: "goa",
    name: "Goa trip",
    owner_id: "Priya",
    is_personal: false,
    uses_cycles: false,
    tracks_income: false,
    tracks_budget: true,
    icon: "plane",
    color: "blue",
    cycle_start_day: 1,
    currency: "INR",
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await priya.push([
    { table: "ledgers", row },
    {
      table: "cycles",
      row: {
        id: "period",
        ledger_id: "goa",
        start_date: "2026-12-03",
        end_date: "2026-12-09",
        budget_paise: 60_000_00,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    },
  ]);
  const answer = await priya.createInvite("goa");
  if (answer.status !== "ok") throw new Error(answer.status);
  return answer.value.code;
}

async function renderScreen(
  Screen: () => React.ReactNode,
  params: Record<string, string> = {},
) {
  mockParams = params;
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Screen />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

const names = () => listLedgers(TODAY).map((l) => l.ledger.name);
const people = (id: string) =>
  listLedgers(TODAY)
    .find((l) => l.ledger.id === id)
    ?.members.map((m) => m.name);
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const snackbar = () => useSnackbarStore.getState().current?.message;

beforeEach(() => {
  jest.clearAllMocks();
  useSnackbarStore.setState({ current: null });
});

afterEach(() => setSyncServer(null));

describe("the owner", () => {
  it("removes someone after a confirmation", async () => {
    await setup();
    const id = await sharedTrip();
    await renderScreen(LedgerScreen, { id });

    expect(screen.getByText("You")).toBeOnTheScreen();
    expect(screen.getByText("Rohan Das")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Invite people, 2 of 6 people" }),
    ).toBeOnTheScreen();
    await press("Remove Rohan");
    expect(screen.getByText("Remove Rohan?")).toBeOnTheScreen();
    expect(people(id)).toHaveLength(2);
    await press("Remove");
    expect(people(id)).toEqual(["Asha Rao"]);
    expect(snackbar()).toBe("Rohan removed from Goa trip");
  });

  it("invites with a code to copy", async () => {
    await setup();
    await renderScreen(LedgerScreen, { id: newTrip() });
    await press("Invite people, 1 of 6 people");
    expect(
      await screen.findByText(/^Works until .* · 5 spots left$/),
    ).toBeOnTheScreen();
    await press("Copy code");
    expect(mockCopy).toHaveBeenCalledWith("COD E0");
    await waitFor(() => expect(snackbar()).toBe("Code copied"));
  });

  it("sees the spots go down as people join", async () => {
    await setup();
    const id = newTrip();
    await renderScreen(LedgerScreen, { id });
    await press("Invite people, 1 of 6 people");
    expect(await screen.findByText(/ 5 spots left$/)).toBeOnTheScreen();
    server.as("Priya Sharma");
    server.addMember(id, "Priya Sharma");
    await act(async () => {
      await syncNow();
    });
    expect(screen.getByText(/ 4 spots left$/)).toBeOnTheScreen();
  });

  it("is asked to sign in first, and shares nothing before", async () => {
    await setup({ signedIn: false });
    await renderScreen(LedgerScreen, { id: newTrip() });
    await press("Invite people, 1 of 6 people");
    expect(screen.getByText("Sign in to share")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeOnTheScreen();
    expect(server.rows("ledgers")).toEqual([]);
  });

  it("can try again when offline", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    await setup();
    server.flags.online = false;
    await renderScreen(LedgerScreen, { id: newTrip() });
    await press("Invite people, 1 of 6 people");
    expect(
      await screen.findByText(/^Couldn’t reach the server/),
    ).toBeOnTheScreen();
    server.flags.online = true;
    await press("Try again");
    expect(await screen.findByText(/5 spots left$/)).toBeOnTheScreen();
  });

  it("hears that someone joined", async () => {
    await setup();
    const id = newTrip();
    shareLedger(id);
    await syncNow();
    await renderScreen(MembershipNotices);
    server.as("Priya Sharma");
    server.addMember(id, "Priya Sharma");
    await act(async () => {
      await syncNow();
    });
    expect(snackbar()).toBe("Priya joined Goa trip");
  });
});

describe("a member", () => {
  async function joinTrip() {
    const code = await priyasTrip();
    await server.as("asha").acceptInvite(code);
    await syncNow();
  }

  it("sees what the ledger tracks, and can only leave", async () => {
    await setup();
    await joinTrip();
    await renderScreen(LedgerScreen, { id: "goa" });

    expect(screen.getByText(/^Owned by Priya/)).toBeOnTheScreen();
    expect(screen.getByText("₹60,000 in all")).toBeOnTheScreen();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^Invite|^Remove/ }),
    ).toBeNull();

    await press("Leave Goa trip");
    expect(screen.getByText("Leave Goa trip?")).toBeOnTheScreen();
    await press("Leave");
    await waitFor(() => expect(snackbar()).toBe("You left Goa trip"));
    expect(names()).toEqual(["Personal"]);
    expect(mockBack).toHaveBeenCalled();
    expect(screen.queryByText("Ledger not found")).toBeNull();
  });

  it("is told once when removed", async () => {
    await setup();
    await joinTrip();
    await renderScreen(MembershipNotices);
    server.removeMember("goa", "asha");
    await act(async () => {
      await syncNow();
    });
    expect(
      await screen.findByText("You were removed from Goa trip", undefined, {
        timeout: 3000,
      }),
    ).toBeOnTheScreen();
    await press("Got it");
    await screen.unmount();
    await renderScreen(MembershipNotices);
    await act(() => new Promise((resolve) => setTimeout(resolve, 1200)));
    expect(screen.queryByText(/^You were removed/)).toBeNull();
  });
});

describe("joining", () => {
  it("takes a typed code or a pasted link", async () => {
    await setup();
    await renderScreen(JoinCode);
    const input = screen.getByLabelText("Invite code");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    await act(async () => {
      await fireEvent.changeText(
        input,
        "https://rickbhatt.github.io/cowrie/join#k7m4qx",
      );
    });
    await press("Continue");
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: "/join/[code]",
      params: { code: "K7M4QX" },
    });
  });

  it("shows the ledger first, then joins and opens it", async () => {
    await setup();
    const code = await priyasTrip();
    await renderScreen(JoinPreview, { code });
    expect(await screen.findByText("Priya invited you")).toBeOnTheScreen();
    expect(names()).toEqual(["Personal"]);
    await press("Join Goa trip");
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith("/"));
    expect(snackbar()).toBe("You joined Goa trip");
    expect(listLedgers(TODAY).find((l) => l.isActive)?.ledger.name).toBe(
      "Goa trip",
    );
  });

  it("says when a code doesn't work", async () => {
    await setup();
    await renderScreen(JoinPreview, { code: "CODE9" });
    expect(
      await screen.findByText(/^That code doesn’t work/),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Join/ })).toBeNull();
  });

  it("asks to sign in first", async () => {
    await setup({ signedIn: false });
    await renderScreen(JoinPreview, { code: "K7M4QX" });
    expect(screen.getByText("Sign in to join")).toBeOnTheScreen();
  });
});
