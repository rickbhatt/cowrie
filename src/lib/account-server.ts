import type { AccountServer } from "@/types";

import { getSupabase } from "./supabase";

/** The user's account on the server (Supabase Auth), behind `AccountServer`. */
export const supabaseAccountServer: AccountServer = {
  signIn: async (idToken) => {
    const { data, error } = await getSupabase().auth.signInWithIdToken({
      provider: "google",
      token: idToken,
    });
    if (error) throw error;
    return data.user.id;
  },
  signOut: async () => {
    // "local": the default would sign out the user's other phones too.
    const { error } = await getSupabase().auth.signOut({ scope: "local" });
    if (error) throw error;
  },
  deleteAccount: async () => {
    const { error } = await getSupabase().rpc("delete_account");
    if (error) throw error;
  },
};
