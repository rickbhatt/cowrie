/*
 * Where the app finds its server (shared ledgers only). Plain constants in the JS bundle, so
 * an EAS Update can change them without a Play release.
 *
 * If *.supabase.co gets blocked in India: point SUPABASE_URL at a Cloudflare Worker on
 * *.workers.dev that forwards /rest/v1, /auth/v1, /functions/v1 and /realtime/v1
 * (websockets), then run `bun run update:production` (and `update:preview`). An update only
 * reaches builds with the same app version (see runtimeVersion in app.config.ts). REST, Auth,
 * Edge Functions and Realtime all follow this one address, so never write it anywhere else.
 */
export const SUPABASE_URL = "https://vjtmkketepmviypdewut.supabase.co";

/** Meant to be public: row level security protects the data. Never put a secret key here. */
export const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_V42o5zSxrN4OAfkNoY-nEA_DGM6qfNg";

/**
 * The "Web application" OAuth client in the same Google Cloud project as the Android ones
 * (public, not a secret). Google issues the ID token the server checks for this client, so
 * it must also be in Supabase › Authentication › Google › Client IDs. While null, signing in
 * only connects Google Drive and no server account is made. A wrong value breaks Google
 * sign-in altogether (DEVELOPER_ERROR), Drive included.
 */
export const GOOGLE_WEB_CLIENT_ID: string | null =
  "618071901381-rjhugjd2met56net1b73pn721g59sief.apps.googleusercontent.com";
