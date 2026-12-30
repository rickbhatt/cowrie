import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
  type User,
} from "@react-native-google-signin/google-signin";
import { fetch } from "expo/fetch";
import { Directory, File, Paths } from "expo-file-system";

import { BackupError } from "@/data/errors";
import type { BackupCloud, DriveFile, GoogleAccount } from "@/types";

import { GOOGLE_WEB_CLIENT_ID } from "./supabase-config";

/*
 * Google sign-in and the Drive REST calls behind `BackupCloud` (ported from PassCrate).
 * Sign-in asks only for the app-private Drive folder (appDataFolder): the backup is
 * invisible in the user's Drive and other apps can't read it. Android needs an OAuth
 * client for each package id and signing SHA-1 in the Google Cloud project, Drive API on.
 */

const DRIVE_APPDATA_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_BASE_URL = "https://www.googleapis.com";
/** The single backup file kept in appDataFolder. */
const BACKUP_FILE_NAME = "cowrie-backup.db";
const FILE_FIELDS = "id,name,size,modifiedTime";

/** Google's connectivity check: an empty 204 when Google is reachable. */
const CONNECTIVITY_CHECK_URL = "https://clients3.google.com/generate_204";
const CONNECTIVITY_TIMEOUT_MS = 5000;

let isConfigured = false;

/** Safe to call repeatedly; `GoogleSignin.configure` only runs once. */
function configure(): void {
  if (isConfigured) return;
  GoogleSignin.configure({
    scopes: [DRIVE_APPDATA_SCOPE],
    webClientId: GOOGLE_WEB_CLIENT_ID ?? undefined,
  });
  isConfigured = true;
}

const toAccount = ({ user }: User): GoogleAccount => ({
  email: user.email,
  name: user.name,
  photo: user.photo,
});

function isSignedIn(): boolean {
  configure();
  return GoogleSignin.hasPreviousSignIn();
}

async function getAccount(): Promise<GoogleAccount | null> {
  if (!isSignedIn()) return null;
  const cached = GoogleSignin.getCurrentUser();
  if (cached) return toAccount(cached);
  const response = await GoogleSignin.signInSilently();
  return response.type === "success" ? toAccount(response.data) : null;
}

async function getIdToken(): Promise<string | null> {
  if (!GOOGLE_WEB_CLIENT_ID) return null;
  configure();
  // Not the cached user: its token may have expired.
  const response = await GoogleSignin.signInSilently();
  const idToken = response.type === "success" ? response.data.idToken : null;
  if (!idToken) throw new Error("Google gave no ID token");
  return idToken;
}

async function signIn(): Promise<GoogleAccount | null> {
  configure();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;

    // The user can untick Drive access on the consent screen.
    if (!response.data.scopes.includes(DRIVE_APPDATA_SCOPE)) {
      const scoped = await GoogleSignin.addScopes({
        scopes: [DRIVE_APPDATA_SCOPE],
      });
      if (!scoped || !isSuccessResponse(scoped)) {
        await GoogleSignin.signOut();
        throw new BackupError("Cowrie needs Drive access to back up.");
      }
    }
    return toAccount(response.data);
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new BackupError(
          "Google Play services is missing or out of date.",
        );
      }
    }
    // What's left is unexpected, e.g. DEVELOPER_ERROR from a missing SHA-1.
    throw error;
  }
}

async function signOut(): Promise<void> {
  configure();
  await GoogleSignin.revokeAccess().catch(() => null);
  await GoogleSignin.signOut();
}

/** Non-2xx Drive responses, so callers can branch on `status`. */
class DriveError extends Error {
  constructor(readonly status: number) {
    super(`Drive request failed (${status})`);
    this.name = "DriveError";
  }
}

async function driveFetch(path: string, init: RequestInit = {}) {
  if (!(await getAccount()))
    throw new BackupError("Sign in with Google first.");
  const { accessToken } = await GoogleSignin.getTokens();
  const response = await fetch(`${DRIVE_BASE_URL}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
  } as Parameters<typeof fetch>[1]);
  if (!response.ok) throw new DriveError(response.status);
  return response;
}

type RawDriveFile = {
  id: string;
  name: string;
  size?: string;
  modifiedTime: string;
};

const toDriveFile = (raw: RawDriveFile): DriveFile => ({
  id: raw.id,
  name: raw.name,
  size: Number(raw.size ?? 0),
  modifiedTime: new Date(raw.modifiedTime),
});

async function findBackup(): Promise<DriveFile | null> {
  const params = new URLSearchParams({
    spaces: "appDataFolder",
    q: `name = '${BACKUP_FILE_NAME}' and trashed = false`,
    orderBy: "modifiedTime desc",
    pageSize: "1",
    fields: `files(${FILE_FIELDS})`,
  });
  const response = await driveFetch(`/drive/v3/files?${params}`);
  const { files } = (await response.json()) as { files?: RawDriveFile[] };
  return files?.[0] ? toDriveFile(files[0]) : null;
}

async function createBackup(): Promise<string> {
  const response = await driveFetch("/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: BACKUP_FILE_NAME,
      parents: ["appDataFolder"],
      mimeType: "application/octet-stream",
    }),
  });
  const { id } = (await response.json()) as { id: string };
  return id;
}

async function upload(fileId: string, uri: string): Promise<DriveFile | null> {
  const bytes = await new File(uri).bytes();
  try {
    const response = await driveFetch(
      `/upload/drive/v3/files/${fileId}?uploadType=media&fields=${FILE_FIELDS}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/octet-stream" },
        body: bytes as BodyInit,
      },
    );
    return toDriveFile((await response.json()) as RawDriveFile);
  } catch (error) {
    if (error instanceof DriveError && error.status === 404) return null;
    throw error;
  }
}

async function download(fileId: string): Promise<string> {
  const response = await driveFetch(`/drive/v3/files/${fileId}?alt=media`);
  const bytes = await response.bytes();
  const folder = new Directory(Paths.cache, "backup-download");
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const file = new File(folder, "backup.db");
  file.write(bytes);
  return file.uri;
}

async function deleteBackup(fileId: string): Promise<void> {
  try {
    await driveFetch(`/drive/v3/files/${fileId}`, { method: "DELETE" });
  } catch (error) {
    // Already gone counts as deleted.
    if (!(error instanceof DriveError && error.status === 404)) throw error;
  }
}

/** Whether Google is reachable right now. Never throws. */
async function isOnline(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONNECTIVITY_TIMEOUT_MS);
  try {
    const response = await fetch(CONNECTIVITY_CHECK_URL, {
      signal: controller.signal,
    });
    return response.status === 204 || response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export const googleDriveCloud: BackupCloud = {
  isSignedIn,
  getAccount,
  getIdToken,
  signIn,
  signOut,
  findBackup,
  createBackup,
  upload,
  download,
  deleteBackup,
  isOnline,
};
