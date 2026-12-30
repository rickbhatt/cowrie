import {
  createSupabaseClient,
  getSupabase,
  SUPABASE_STORAGE_KEY,
} from "./supabase";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

const mockStored = new Map<string, string>();
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStored.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      mockStored.set(key, value);
    },
    removeItem: async (key: string) => {
      mockStored.delete(key);
    },
  },
}));

const WORKER = "https://cowrie-api.example.workers.dev";

describe("supabase config", () => {
  it("is an https origin, with no path the services would be appended to", () => {
    expect(SUPABASE_URL).toBe(new URL(SUPABASE_URL).origin);
    expect(SUPABASE_URL).toMatch(/^https:/);
  });

  it("ships the publishable key, never a secret one", () => {
    expect(SUPABASE_PUBLISHABLE_KEY).toMatch(/^sb_publishable_/);
  });
});

describe("getSupabase", () => {
  it("returns one shared client", () => {
    expect(getSupabase()).toBe(getSupabase());
  });
});

describe("createSupabaseClient with another server URL", () => {
  const realFetch = global.fetch;
  const realWebSocket = global.WebSocket;
  let requests: string[];
  let sockets: string[];

  beforeEach(() => {
    requests = [];
    sockets = [];
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      requests.push(input instanceof Request ? input.url : String(input));
      return new Response("{}", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
    global.WebSocket = class {
      readyState = 0;
      constructor(url: string) {
        sockets.push(url);
      }
      close() {}
      send() {}
    } as unknown as typeof WebSocket;
  });

  afterEach(() => {
    global.fetch = realFetch;
    global.WebSocket = realWebSocket;
  });

  it("reaches REST, Auth, Edge Functions and Realtime through it", async () => {
    const supabase = createSupabaseClient(WORKER);
    await supabase.from("ledgers").select("id");
    await supabase.auth.signInWithOtp({ email: "someone@example.com" });
    await supabase.functions.invoke("ping");
    supabase.realtime.connect();
    await supabase.realtime.disconnect();

    expect(requests.map((url) => url.split("?")[0])).toEqual([
      `${WORKER}/rest/v1/ledgers`,
      `${WORKER}/auth/v1/otp`,
      `${WORKER}/functions/v1/ping`,
    ]);
    expect(sockets).toHaveLength(1);
    expect(sockets[0]).toMatch(
      /^wss:\/\/cowrie-api\.example\.workers\.dev\/realtime\/v1\/websocket\?/,
    );
  });

  it("finds the saved session after a restart, at the new address too", async () => {
    const session = {
      access_token: "access",
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: "me" },
    };
    mockStored.set(SUPABASE_STORAGE_KEY, JSON.stringify(session));

    for (const url of [SUPABASE_URL, WORKER]) {
      const { auth } = createSupabaseClient(url);
      const { data } = await auth.getSession();
      await auth.stopAutoRefresh();
      expect(data.session?.user.id).toBe("me");
    }
  });

  it("keeps the same session key, so a switch doesn't sign anyone out", () => {
    const keyOf = (url: string) =>
      (createSupabaseClient(url) as unknown as { storageKey: string })
        .storageKey;
    expect(keyOf(WORKER)).toBe(SUPABASE_STORAGE_KEY);
    expect(keyOf(SUPABASE_URL)).toBe(SUPABASE_STORAGE_KEY);
  });
});
