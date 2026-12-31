import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import {
  setAccountServer,
  setBackupCloud,
  setBackupFiles,
  setDatabase,
  setSyncServer,
} from "@/data";
import { supabaseAccountServer } from "@/lib/account-server";
import { backupNotifier } from "@/lib/backup-notifications";
import { googleDriveCloud } from "@/lib/google-drive";
import { supabaseSyncServer } from "@/lib/sync-server";

import { deviceBackupFiles } from "./backup-files";
import { db } from "./client";
import migrations from "./migrations/migrations";
import { seedDatabase, seedFlags } from "./seed";

let prepared: Promise<{ seeded: boolean }> | null = null;

/**
 * What both the app and the background backup task need before touching data: migrations,
 * the idempotent first-launch seed, and the database, backup files and Drive handed to the
 * data layer. No React and no UI, so it also runs while the app is closed. Runs once per
 * JS runtime: when the background task and the app start in the same runtime, the second
 * caller waits for the first. A failure lets the next call try again.
 */
export function prepareCore(): Promise<{ seeded: boolean }> {
  prepared ??= (async () => {
    await migrate(db, migrations);
    const { seeded } = seedDatabase(db);
    seedFlags(db);
    setDatabase(db);
    setBackupFiles(deviceBackupFiles);
    setBackupCloud(googleDriveCloud, backupNotifier);
    setAccountServer(supabaseAccountServer);
    setSyncServer(supabaseSyncServer);
    return { seeded };
  })().catch((error: unknown) => {
    prepared = null;
    throw error;
  });
  return prepared;
}
