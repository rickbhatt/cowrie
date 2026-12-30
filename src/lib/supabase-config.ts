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
