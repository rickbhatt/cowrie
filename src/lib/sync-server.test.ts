import { ServerUnreachableError } from "@/data/errors";

import { supabaseSyncServer } from "./sync-server";

const mockRpc = jest.fn();
const mockGetSession = jest.fn();
const mockSetAuth = jest.fn(async () => {});
const mockRemoveChannel = jest.fn();
let mockStatus: (status: string) => void = () => {};
const mockChannel = {
  on: jest.fn(),
  subscribe: jest.fn((callback: (status: string) => void) => {
    mockStatus = callback;
  }),
};
const mockCreateChannel = jest.fn((..._args: unknown[]) => mockChannel);

jest.mock("./sentry", () => ({ reportError: jest.fn() }));
jest.mock("./supabase", () => ({
  getSupabase: () => ({
    rpc: mockRpc,
    auth: { getSession: mockGetSession },
    realtime: { setAuth: mockSetAuth },
    channel: mockCreateChannel,
    removeChannel: mockRemoveChannel,
  }),
}));

const settle = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => jest.clearAllMocks());

it("tells no connection from the server's own errors", async () => {
  mockRpc.mockResolvedValueOnce({
    data: null,
    error: { code: "", message: "TypeError: Network request failed" },
  });
  await expect(supabaseSyncServer.pull("goa", null)).rejects.toThrow(
    ServerUnreachableError,
  );
  mockRpc.mockResolvedValueOnce({
    data: null,
    error: { code: "42883", message: "no such function" },
  });
  const failure = await supabaseSyncServer.pull("goa", null).catch((e) => e);
  expect(failure).not.toBeInstanceOf(ServerUnreachableError);
  expect(failure.message).toBe("42883: no such function");
});

it("needs an answer for every pushed row", async () => {
  mockRpc.mockResolvedValue({ data: [{ status: "ok" }], error: null });
  const change = { table: "expenses" as const, row: { id: "a" } };
  await expect(supabaseSyncServer.push([change])).resolves.toHaveLength(1);
  await expect(supabaseSyncServer.push([change, change])).rejects.toThrow();
  expect(mockRpc).toHaveBeenLastCalledWith("push_changes", {
    changes: [change, change],
  });
});

it("tells a lost connection from being signed out", async () => {
  mockGetSession.mockResolvedValueOnce({
    data: { session: null },
    error: null,
  });
  await expect(supabaseSyncServer.getUserId()).resolves.toBeNull();
  const error = Object.assign(new Error("offline"), {
    name: "AuthRetryableFetchError",
  });
  mockGetSession.mockResolvedValueOnce({ data: { session: null }, error });
  await expect(supabaseSyncServer.getUserId()).rejects.toThrow(
    ServerUnreachableError,
  );
});

it("listens to every table of the ledger, and says so on each connection", async () => {
  const onChange = jest.fn();
  const stop = supabaseSyncServer.subscribe("goa", onChange);
  await settle();
  expect(mockSetAuth).toHaveBeenCalled();
  expect(
    mockChannel.on.mock.calls.map(([, { table, filter }]) => [table, filter]),
  ).toEqual([
    ["ledgers", "id=eq.goa"],
    ["ledger_members", "ledger_id=eq.goa"],
    ["cycles", "ledger_id=eq.goa"],
    ["categories", "ledger_id=eq.goa"],
    ["incomes", "ledger_id=eq.goa"],
    ["expenses", "ledger_id=eq.goa"],
  ]);
  mockStatus("SUBSCRIBED");
  mockStatus("CHANNEL_ERROR");
  mockStatus("SUBSCRIBED");
  expect(onChange).toHaveBeenCalledTimes(2);
  stop();
  mockStatus("SUBSCRIBED");
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannel);
});

it("never joins a channel that was let go before it could", async () => {
  supabaseSyncServer.subscribe("goa", jest.fn())();
  await settle();
  expect(mockChannel.subscribe).not.toHaveBeenCalled();
});

it("never reuses a topic", () => {
  supabaseSyncServer.subscribe("goa", jest.fn());
  supabaseSyncServer.subscribe("goa", jest.fn());
  const [first, second] = mockCreateChannel.mock.calls.map(([topic]) => topic);
  expect(first).not.toBe(second);
});
