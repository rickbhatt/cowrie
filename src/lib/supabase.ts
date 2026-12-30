import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

/**
 * Where the signed-in session is stored. Fixed, because supabase-js otherwise names it after
 * the server's host: switching SUPABASE_URL would sign everyone out.
 */
export const SUPABASE_STORAGE_KEY = "cowrie-auth";

/** A client for the server at `url`; every service (REST, Auth, …) is reached through it. */
export function createSupabaseClient(url: string): SupabaseClient {
  return createClient(url, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storageKey: SUPABASE_STORAGE_KEY, detectSessionInUrl: false },
  });
}

let client: SupabaseClient | undefined;

/** The app's one client, created on first use so the app starts without it. */
export function getSupabase(): SupabaseClient {
  client ??= createSupabaseClient(SUPABASE_URL);
  return client;
}
