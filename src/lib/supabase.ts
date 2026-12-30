import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Storage from "expo-sqlite/kv-store";
import { AppState } from "react-native";

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

/**
 * Where the signed-in session is stored. Fixed, because supabase-js otherwise names it after
 * the server's host: switching SUPABASE_URL would sign everyone out.
 */
export const SUPABASE_STORAGE_KEY = "cowrie-auth";

/** A blocked address can leave a request hanging; past this it fails like being offline. */
const REQUEST_TIMEOUT_MS = 15_000;

const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, REQUEST_TIMEOUT_MS);
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener("abort", abort);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    init?.signal?.removeEventListener("abort", abort);
  }
};

/**
 * A client for the server at `url`; every service (REST, Auth, …) is reached through it. The
 * session is kept in expo-sqlite's key-value store: a file of its own, so it's never in a
 * backup of the app's database.
 */
export function createSupabaseClient(url: string): SupabaseClient {
  return createClient(url, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: Storage,
      storageKey: SUPABASE_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithTimeout },
  });
}

let client: SupabaseClient | undefined;

/**
 * The app's one client, created on first use so the app starts without it. It refreshes the
 * session's token only while the app is in the foreground.
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    const { auth } = (client = createSupabaseClient(SUPABASE_URL));
    AppState.addEventListener("change", (state) => {
      if (state === "active") void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    });
  }
  return client;
}
