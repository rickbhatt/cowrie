import { drizzle } from "drizzle-orm/expo-sqlite";
import { Directory, File, Paths } from "expo-file-system";
import { openDatabaseSync } from "expo-sqlite";

import type { BackupFiles } from "@/types";

import { expoDb } from "./client";
import * as schema from "./schema";

/*
 * The file work behind backup and restore, on the device. Backups are made in, and picked
 * files moved to, folders in the cache; DatabaseGate hands this to the data layer.
 */

const toFsPath = (uri: string) =>
  decodeURIComponent(uri.replace(/^file:\/\//, ""));
const toFileUri = (path: string) =>
  path.startsWith("file://") ? path : `file://${path}`;

/** The files SQLite keeps next to a database while it's open. */
const SIDECARS = ["-wal", "-shm", "-journal"];

const deleteIfExists = (file: File) => {
  if (file.exists) file.delete();
};

/** An empty cache folder (earlier backups and restores are cleared first). */
function freshFolder(name: string): Directory {
  const folder = new Directory(Paths.cache, name);
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return folder;
}

/** `VACUUM INTO` writes a consistent copy, the write-ahead log included. */
function snapshot(fileName: string): string {
  const file = new File(freshFolder("backup-export"), fileName);
  expoDb.runSync("VACUUM INTO ?", toFsPath(file.uri));
  return file.uri;
}

function stage(uri: string): string {
  const target = new File(freshFolder("backup-restore"), "restore.db");
  new File(uri).moveSync(target);
  return target.uri;
}

function open(uri: string) {
  const file = new File(uri);
  const raw = openDatabaseSync(
    file.name,
    {},
    toFsPath(file.parentDirectory.uri),
  );
  return { db: drizzle(raw, { schema }), close: () => raw.closeSync() };
}

function discard(uri: string): void {
  const file = new File(uri);
  for (const suffix of SIDECARS) {
    deleteIfExists(new File(`${file.uri}${suffix}`));
  }
  deleteIfExists(file);
}

/**
 * Closes the live database and moves the staged file into its place, keeping the old file
 * as `.old` until the new one is in; if a step fails, the old file goes back.
 */
function replaceLive(uri: string): void {
  const livePath = expoDb.databasePath;
  const liveUri = toFileUri(livePath);
  const oldUri = `${liveUri}.old`;
  expoDb.closeSync();
  try {
    for (const suffix of SIDECARS) {
      deleteIfExists(new File(`${liveUri}${suffix}`));
    }
    deleteIfExists(new File(oldUri));
    const live = new File(liveUri);
    if (live.exists) live.moveSync(new File(oldUri));
    new File(uri).moveSync(new File(liveUri));
    deleteIfExists(new File(oldUri));
  } catch (error) {
    const old = new File(oldUri);
    if (old.exists) old.moveSync(new File(liveUri), { overwrite: true });
    throw error;
  }
}

export const deviceBackupFiles: BackupFiles = {
  snapshot,
  stage,
  open,
  discard,
  replaceLive,
};
