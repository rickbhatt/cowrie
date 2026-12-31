import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

import { toCalendarDate } from "@/domain/dates";
import type { SyncServer } from "@/types";

import { adoptLocalUser } from "./account";
import { listCategories } from "./categories";
import { setSyncServer, write } from "./database";
import { addExpense } from "./expenses";
import { createLedger } from "./ledger-edits";
import { getActiveLedger } from "./ledgers";
import { shareLedger } from "./sync";
import { useSync } from "./sync-keeper";
import { createTestSyncServer } from "./test-sync-server";
import { coverCycles, setupData } from "./test-utils";

const TODAY = toCalendarDate();

let server: ReturnType<typeof createTestSyncServer>;
let api: SyncServer;
let setAppState: (state: "active" | "background") => void;

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

/** A signed-in phone; `shared` gives it a shared ledger too. */
async function setup({ shared = true, signedIn = true } = {}) {
  const { db } = await setupData();
  coverCycles(TODAY);
  server = createTestSyncServer();
  api = server.as("asha");
  setSyncServer(api);
  if (signedIn) {
    db.transaction((tx) => adoptLocalUser(tx, "asha", "Asha"));
  }
  if (!shared) return "";
  const ledgerId = createLedger(
    {
      name: "Goa",
      icon: "plane",
      color: "teal",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: false,
      startDate: TODAY,
      endDate: null,
      budgetPaise: null,
    },
    TODAY,
  );
  shareLedger(ledgerId);
  return ledgerId;
}

const spend = (ledgerId: string) =>
  addExpense({
    ledgerId,
    amountPaise: 100,
    date: TODAY,
    categoryId: listCategories({ ledgerId })[0].id,
    paymentMethod: "upi",
  });

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(AppState, "addEventListener").mockImplementation(((
    _: string,
    listener: (state: string) => void,
  ) => {
    setAppState = listener;
    return { remove: () => {} };
  }) as never);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  setSyncServer(null);
});

describe("useSync", () => {
  it("syncs when the app opens, after a change here and when told of one", async () => {
    const ledgerId = await setup();
    await renderHook(() => useSync());
    await wait(500);
    expect(server.row("ledgers", ledgerId)).toBeDefined();
    expect(server.listeners.size).toBe(1);

    let id = "";
    await act(async () => {
      id = spend(ledgerId);
    });
    await wait(500);
    expect(server.row("expenses", id)).toBeDefined();

    // Its own change is told back, and pulling it changes nothing.
    await wait(1000);
    const pulls = server.calls.pull;
    await wait(60_000);
    expect(server.calls.pull).toBe(pulls);

    await act(async () => server.addMember(ledgerId, "asha", true));
    await wait(500);
    expect(server.calls.pull).toBe(pulls + 1);
  });

  it("lets go in the background and catches up on return", async () => {
    await setup();
    const { unmount } = await renderHook(() => useSync());
    await wait(500);
    await act(async () => setAppState("background"));
    expect(server.listeners.size).toBe(0);
    const pulls = server.calls.pull;
    await wait(600_000);
    expect(server.calls.pull).toBe(pulls);

    await act(async () => setAppState("active"));
    await wait(500);
    expect(server.listeners.size).toBe(1);
    expect(server.calls.pull).toBeGreaterThan(pulls);
    await unmount();
    expect(server.listeners.size).toBe(0);
  });

  it("tries again after a failure, less and less often", async () => {
    const ledgerId = await setup();
    server.flags.online = false;
    const memberships = jest.spyOn(api, "listMemberships");
    await renderHook(() => useSync());
    await wait(400);
    expect(memberships).toHaveBeenCalledTimes(1);
    await wait(5_000);
    expect(memberships).toHaveBeenCalledTimes(2);
    await wait(5_000);
    expect(memberships).toHaveBeenCalledTimes(2);
    server.flags.online = true;
    await wait(10_000);
    expect(server.row("ledgers", ledgerId)).toBeDefined();
    const calls = memberships.mock.calls.length;
    await wait(600_000);
    expect(memberships).toHaveBeenCalledTimes(calls);
  });

  it("opens no connection without a shared ledger", async () => {
    await setup({ shared: false });
    const memberships = jest.spyOn(api, "listMemberships");
    await renderHook(() => useSync());
    await wait(500);
    expect(memberships).toHaveBeenCalledTimes(1);
    expect(server.listeners.size).toBe(0);
    await act(async () => void spend(getActiveLedger().id));
    await wait(1000);
    expect(server.calls.push).toBe(0);
  });

  it("does nothing until the user signs in", async () => {
    const { db } = await setupData().then((phone) => {
      server = createTestSyncServer();
      api = server.as("asha");
      setSyncServer(api);
      return phone;
    });
    const memberships = jest.spyOn(api, "listMemberships");
    await renderHook(() => useSync());
    await wait(1000);
    expect(memberships).not.toHaveBeenCalled();
    expect(db).toBeDefined();
    await act(async () =>
      write(["settings"], (tx) => adoptLocalUser(tx, "asha", "Asha")),
    );
    await wait(500);
    expect(memberships).toHaveBeenCalledTimes(1);
  });
});
