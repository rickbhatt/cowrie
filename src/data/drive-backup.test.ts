import { copyFileSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { eq } from "drizzle-orm";

import type {
  AccountServer,
  BackupCloud,
  BackupNotifier,
  DriveFile,
  ExpenseInput,
  GoogleAccount,
} from "@/types";

import { setSetting } from "@/db/mutations/settings.mutations";
import {
  expenses,
  goalEntries,
  goals,
  incomes,
  ledgerMembers,
  ledgers,
} from "@/db/schema";
import { getUser } from "@/db/queries/users.queries";

import { applyRestore, exportBackup, prepareRestore } from "./backup";
import { listCategories } from "./categories";
import { getDatabase, setAccountServer, setBackupCloud } from "./database";
import {
  autoBackupIfDue,
  checkDriveAfterConnect,
  connectGoogleAccount,
  deleteDriveBackup,
  deleteGoogleAccount,
  disconnectGoogleAccount,
  findDriveBackup,
  getDriveBackupState,
  getGoogleAccount,
  markInterruptedBackup,
  prepareDriveRestore,
  runBackup,
  setAutoBackup,
  skipDriveBackup,
  waitForBackup,
} from "./drive-backup";
import { addExpense, deleteExpense, listExpenses } from "./expenses";
import { getThemePreference, setThemePreference } from "./settings";
import { addGoal, addGoalEntry } from "./goals";
import { addIncome } from "./incomes";
import { getSession } from "./session";
import { coverCycles, setupData, tempPath } from "./test-utils";

const TODAY = "2026-11-28";
const NOW = new Date("2026-11-28T10:00:00Z");
/** The last minute of the moment's day, phone time. */
const lateSameDay = (moment: Date) =>
  new Date(moment.getFullYear(), moment.getMonth(), moment.getDate(), 23, 59);
/** The first minute of the next day, phone time: under 24 h later. */
const earlyNextDay = (moment: Date) =>
  new Date(moment.getFullYear(), moment.getMonth(), moment.getDate() + 1, 0, 1);
const ME: GoogleAccount = { email: "me@example.com", name: "Me", photo: null };

/** An in-memory Drive appDataFolder holding real files, and a sign-in. */
function fakeCloud() {
  const files = new Map<string, DriveFile & { path: string | null }>();
  let account: GoogleAccount | null = null;
  let nextId = 1;
  let clock = NOW.getTime();
  let pickerResult: GoogleAccount | null = ME;
  const flags = { online: true, failUpload: false, serverSignIn: true };
  const cloud = {
    files,
    flags,
    setAccount: (next: GoogleAccount | null) => (account = next),
    setPicker: (next: GoogleAccount | null) => (pickerResult = next),
    /** Writes a backup into Drive as another phone would. */
    put: (path: string, at: Date) => {
      const id = `file-${nextId++}`;
      files.set(id, {
        id,
        name: "cowrie-backup.db",
        size: statSync(path).size,
        modifiedTime: at,
        path,
      });
      return strip(files.get(id)!);
    },
    api: {
      isSignedIn: () => account !== null,
      getAccount: async () => account,
      getIdToken: async () =>
        flags.serverSignIn && account ? `token:${account.email}` : null,
      // Backing out of the picker leaves the current sign-in as it was.
      signIn: async () => {
        if (pickerResult) account = pickerResult;
        return pickerResult;
      },
      signOut: async () => {
        account = null;
      },
      findBackup: async () => {
        const all = [...files.values()].sort(
          (a, b) => b.modifiedTime.getTime() - a.modifiedTime.getTime(),
        );
        return all[0] ? strip(all[0]) : null;
      },
      createBackup: async () => {
        const id = `file-${nextId++}`;
        files.set(id, {
          id,
          name: "cowrie-backup.db",
          size: 0,
          modifiedTime: new Date(clock),
          path: null,
        });
        return id;
      },
      upload: async (fileId: string, uri: string) => {
        if (flags.failUpload) throw new Error("HTTP 500");
        const file = files.get(fileId);
        if (!file) return null;
        const path = tempPath("drive.db");
        copyFileSync(uri, path);
        clock += 60_000;
        Object.assign(file, {
          path,
          size: statSync(path).size,
          modifiedTime: new Date(clock),
        });
        return strip(file);
      },
      download: async (fileId: string) => {
        const path = tempPath("download.db");
        copyFileSync(files.get(fileId)!.path!, path);
        return path;
      },
      deleteBackup: async (fileId: string) => {
        files.delete(fileId);
      },
      isOnline: async () => flags.online,
    } satisfies BackupCloud,
  };
  return cloud;
}

const strip = ({ path: _path, ...file }: DriveFile & { path: string | null }) =>
  file;

/** The server's accounts: "user:<email>" is the id of the one for that Google account. */
function fakeServer() {
  const accounts = new Set<string>();
  const flags = { reachable: true };
  let session: string | null = null;
  const reach = () => {
    if (!flags.reachable) throw new Error("Network request failed");
  };
  return {
    accounts,
    flags,
    session: () => session,
    api: {
      signIn: async (idToken: string) => {
        reach();
        session = idToken.replace("token:", "user:");
        accounts.add(session);
        return session;
      },
      signOut: async () => {
        session = null;
        reach();
      },
      deleteAccount: async () => {
        reach();
        accounts.delete(session!);
      },
    } satisfies AccountServer,
  };
}

function fakeNotifier() {
  return {
    setup: jest.fn(async () => {}),
    started: jest.fn(async () => {}),
    succeeded: jest.fn(async () => {}),
    failed: jest.fn(async () => {}),
  } satisfies BackupNotifier;
}

function settingIn(path: string, key: string): string | undefined {
  const raw = new DatabaseSync(path);
  const row = raw
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  raw.close();
  return row?.value;
}

function expense(overrides: Partial<ExpenseInput> = {}): ExpenseInput {
  return {
    amountPaise: 25_000,
    date: TODAY,
    categoryId: listCategories()[0].id,
    paymentMethod: "upi",
    ...overrides,
  };
}

async function setup({ signedIn = true } = {}) {
  await setupData();
  coverCycles(TODAY);
  const cloud = fakeCloud();
  const notifier = fakeNotifier();
  const server = fakeServer();
  setBackupCloud(cloud.api, notifier);
  setAccountServer(server.api);
  if (signedIn) await connectGoogleAccount();
  return { cloud, notifier, server };
}

/** How many rows of each kind belong to a user, deleted ones included. */
function countUserRows(userId: string): Record<string, number> {
  const db = getDatabase();
  const owned = { expenses, incomes, goals, goalEntries };
  return {
    ledgers: db.select().from(ledgers).where(eq(ledgers.ownerId, userId)).all()
      .length,
    members: db
      .select()
      .from(ledgerMembers)
      .where(eq(ledgerMembers.userId, userId))
      .all().length,
    ...Object.fromEntries(
      Object.entries(owned).map(([kind, table]) => [
        kind,
        db.select().from(table).where(eq(table.createdBy, userId)).all().length,
      ]),
    ),
  };
}

describe("runBackup", () => {
  it("needs a connected account", async () => {
    const { notifier } = await setup({ signedIn: false });

    expect(await runBackup()).toEqual({
      ok: false,
      message: "Sign in with Google first.",
    });
    expect(getDriveBackupState().status).toBe("idle");
    expect(notifier.started).not.toHaveBeenCalled();
  });

  it("uploads a copy of the database to a new Drive file and records it", async () => {
    const { cloud, notifier } = await setup();
    addExpense(expense());

    expect(await runBackup(() => NOW)).toEqual({ ok: true });

    const [file] = [...cloud.files.values()];
    const state = getDriveBackupState();
    expect(state).toMatchObject({
      accountEmail: ME.email,
      fileId: file.id,
      lastBackupAt: file.modifiedTime,
      size: file.size,
      status: "success",
      error: null,
    });
    // The copy carries the data, not this phone's Drive state.
    expect(settingIn(file.path!, "drive_file_id")).toBeUndefined();
    expect(settingIn(file.path!, "google_account_email")).toBeUndefined();
    expect(settingIn(file.path!, "backup_exported_at")).toBe(NOW.toISOString());
    expect(notifier.started).toHaveBeenCalledTimes(1);
    expect(notifier.succeeded).toHaveBeenCalledWith(file.modifiedTime);
  });

  it("writes over the same file next time, and finds a new one if it was deleted", async () => {
    const { cloud } = await setup();
    await runBackup();
    const first = getDriveBackupState().fileId!;

    await runBackup();
    expect(cloud.files.size).toBe(1);
    expect(getDriveBackupState().fileId).toBe(first);

    cloud.files.delete(first);
    expect(await runBackup()).toEqual({ ok: true });
    expect(cloud.files.size).toBe(1);
    expect(getDriveBackupState().fileId).not.toBe(first);
  });

  it("joins a backup that's already running", async () => {
    const { cloud } = await setup();
    const [a, b] = [runBackup(), runBackup()];
    expect(a).toBe(b);
    await a;
    expect(cloud.files.size).toBe(1);
  });

  it("records a failure with a message for the user", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { cloud, notifier } = await setup();
    cloud.flags.failUpload = true;

    expect(await runBackup()).toEqual({
      ok: false,
      message: "Couldn’t back up right now. Try again later.",
    });
    expect(getDriveBackupState()).toMatchObject({
      status: "failed",
      error: "Couldn’t back up right now. Try again later.",
    });
    expect(notifier.failed).toHaveBeenCalledTimes(1);

    cloud.flags.online = false;
    expect(await runBackup()).toMatchObject({
      message: "You’re offline. Connect to the internet and try again.",
    });
  });

  it("marks a backup the app closed during as failed", async () => {
    await setup();
    await runBackup();
    // As if the app was killed mid-backup.
    setSetting(getDatabase(), "drive_backup_status", "running");

    markInterruptedBackup();
    expect(getDriveBackupState()).toMatchObject({
      status: "failed",
      error: "Cowrie closed before the backup finished.",
    });
  });

  it("leaves a backup still running in this runtime alone", async () => {
    const { cloud } = await setup();
    // The background task's upload is still going when the app opens.
    let finishUpload!: () => void;
    const upload = cloud.api.upload;
    cloud.api.upload = (fileId, uri) =>
      new Promise((resolve) => {
        finishUpload = () => resolve(upload(fileId, uri));
      });
    const running = runBackup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(getDriveBackupState().status).toBe("running");

    markInterruptedBackup();
    expect(getDriveBackupState().status).toBe("running");

    finishUpload();
    expect(await running).toEqual({ ok: true });
    expect(getDriveBackupState().status).toBe("success");
  });
});

describe("autoBackupIfDue", () => {
  it("does nothing without an account or with auto backup off", async () => {
    const { cloud } = await setup({ signedIn: false });
    addExpense(expense());
    await autoBackupIfDue(NOW);
    expect(cloud.files.size).toBe(0);

    await connectGoogleAccount();
    setAutoBackup(false);
    await autoBackupIfDue(NOW);
    expect(cloud.files.size).toBe(0);
  });

  it("makes the first backup only once there's data", async () => {
    const { cloud } = await setup();
    await autoBackupIfDue(NOW);
    expect(cloud.files.size).toBe(0);

    addExpense(expense());
    await autoBackupIfDue(NOW);
    expect(cloud.files.size).toBe(1);
  });

  it("backs up again the next day with a change since, even under 24 h later", async () => {
    const { cloud } = await setup();
    addExpense(expense());
    await runBackup();
    const last = getDriveBackupState().lastBackupAt!;
    const upload = jest.spyOn(cloud.api, "upload");
    addExpense(expense());

    await autoBackupIfDue(lateSameDay(last));
    expect(upload).not.toHaveBeenCalled();

    await autoBackupIfDue(earlyNextDay(last));
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("skips the backup while nothing has changed since the last one", async () => {
    const { cloud } = await setup();
    addExpense(expense());
    await runBackup();
    const last = getDriveBackupState().lastBackupAt!;
    const upload = jest.spyOn(cloud.api, "upload");
    const later = new Date(last.getTime() + 3 * 24 * 60 * 60 * 1000);

    // Saving this phone's Drive state (the auto backup switch) isn't a change.
    setAutoBackup(true);
    await autoBackupIfDue(later);
    expect(upload).not.toHaveBeenCalled();

    // Any data write is, a setting included.
    setThemePreference("dark");
    await autoBackupIfDue(later);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("counts a change made while a backup uploads", async () => {
    const { cloud } = await setup();
    addExpense(expense());
    const original = cloud.api.upload.bind(cloud.api);
    jest.spyOn(cloud.api, "upload").mockImplementationOnce(async (...args) => {
      addExpense(expense());
      return original(...args);
    });
    await runBackup();
    const last = getDriveBackupState().lastBackupAt!;
    const upload = jest.spyOn(cloud.api, "upload");
    upload.mockClear();

    await autoBackupIfDue(earlyNextDay(last));
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failed backup, even with no change since", async () => {
    const { cloud } = await setup();
    addExpense(expense());
    await runBackup();
    const last = getDriveBackupState().lastBackupAt!;
    const upload = jest.spyOn(cloud.api, "upload");
    upload.mockRejectedValueOnce(new Error("Drive is down"));
    await runBackup();
    expect(getDriveBackupState().status).toBe("failed");

    upload.mockClear();
    await autoBackupIfDue(earlyNextDay(last));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(getDriveBackupState().status).toBe("success");
  });

  it("never replaces a backup this phone hasn't restored or skipped", async () => {
    const { cloud } = await setup();
    const other = await setupOtherPhoneBackup(cloud);
    addExpense(expense());

    await autoBackupIfDue(NOW);
    expect(cloud.files.get(other.id)!.modifiedTime).toEqual(other.modifiedTime);
    expect(getDriveBackupState().fileId).toBeNull();

    skipDriveBackup(other);
    await autoBackupIfDue(NOW);
    expect(getDriveBackupState().fileId).toBe(other.id);
    expect(cloud.files.get(other.id)!.modifiedTime).not.toEqual(
      other.modifiedTime,
    );
  });
});

describe("checkDriveAfterConnect", () => {
  it("does nothing on a fresh phone with no backup on Drive", async () => {
    const { cloud } = await setup();
    expect(await checkDriveAfterConnect(NOW)).toBeNull();
    await waitForBackup();
    expect(cloud.files.size).toBe(0);
  });

  it("starts the first backup without asking when there's data and no backup", async () => {
    const { cloud } = await setup();
    addExpense(expense());

    expect(await checkDriveAfterConnect(NOW)).toBeNull();
    await waitForBackup();
    expect(cloud.files.size).toBe(1);
    expect(getDriveBackupState().status).toBe("success");
  });

  it("asks to restore an old phone's backup, even with data here, and uploads nothing", async () => {
    const { cloud } = await setup();
    const other = await setupOtherPhoneBackup(cloud);
    addExpense(expense());
    const upload = jest.spyOn(cloud.api, "upload");

    expect(await checkDriveAfterConnect(NOW)).toEqual({
      account: ME,
      file: other,
    });
    await waitForBackup();
    expect(upload).not.toHaveBeenCalled();
  });

  it("backs up to this phone's own backup only on a later day", async () => {
    const { cloud } = await setup();
    addExpense(expense());
    await runBackup();
    const last = getDriveBackupState().lastBackupAt!;
    const upload = jest.spyOn(cloud.api, "upload");
    addExpense(expense());

    expect(await checkDriveAfterConnect(lateSameDay(last))).toBeNull();
    await waitForBackup();
    expect(upload).not.toHaveBeenCalled();

    expect(await checkDriveAfterConnect(earlyNextDay(last))).toBeNull();
    await waitForBackup();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("says why Drive couldn't be checked", async () => {
    const { cloud } = await setup();
    cloud.flags.online = false;
    jest.spyOn(cloud.api, "findBackup").mockRejectedValue(new Error("network"));
    await expect(checkDriveAfterConnect(NOW)).rejects.toThrow(
      "You’re offline. Connect to the internet and try again.",
    );
  });
});

/**
 * A backup on Drive from another phone: this phone's data with one extra expense and a dark
 * theme, made before this phone's own changes.
 */
async function setupOtherPhoneBackup(cloud: ReturnType<typeof fakeCloud>) {
  const id = addExpense(expense({ note: "From the old phone" }));
  setThemePreference("dark");
  const path = exportBackup(TODAY, new Date("2026-11-20T08:00:00Z"));
  // Gone again here, so it only exists in the backup (a deleted row is kept, though).
  deleteExpense(id);
  setThemePreference("system");
  return cloud.put(path, new Date("2026-11-20T08:00:00Z"));
}

describe("restore from Drive", () => {
  it("finds the backup on the connected account", async () => {
    const { cloud } = await setup();
    expect(await findDriveBackup()).toEqual({ account: ME, file: null });

    const file = await setupOtherPhoneBackup(cloud);
    expect(await findDriveBackup()).toEqual({
      account: ME,
      file,
    });
  });

  it("brings the backup in with this phone's data, and backs up to that file after", async () => {
    const { cloud } = await setup();
    const file = await setupOtherPhoneBackup(cloud);
    addExpense(expense({ note: "Only on this phone" }));
    setAutoBackup(false);

    applyRestore(await prepareDriveRestore(file));

    const notes = listExpenses({ includeDeleted: true }).map((e) => e.note);
    expect(notes).toEqual(
      expect.arrayContaining(["From the old phone", "Only on this phone"]),
    );
    expect(getThemePreference()).toBe("dark");
    // The Drive state is this phone's, now pointing at the restored file.
    expect(getDriveBackupState()).toMatchObject({
      accountEmail: ME.email,
      fileId: file.id,
      lastBackupAt: file.modifiedTime,
      size: file.size,
      status: "success",
      autoBackup: false,
    });
  });

  it("says why a download failed", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const { cloud } = await setup();
    const file = await setupOtherPhoneBackup(cloud);
    cloud.api.download = async () => {
      throw new Error("socket closed");
    };
    cloud.flags.online = false;

    await expect(prepareDriveRestore(file)).rejects.toThrow(
      "You’re offline. Connect to the internet and try again.",
    );
  });
});

describe("deleteDriveBackup", () => {
  it("removes the file from Drive, forgets it and turns auto backup off", async () => {
    const { cloud } = await setup();
    await runBackup();

    await deleteDriveBackup();

    expect(cloud.files.size).toBe(0);
    expect(getDriveBackupState()).toMatchObject({
      accountEmail: ME.email,
      fileId: null,
      lastBackupAt: null,
      status: "idle",
      autoBackup: false,
    });
  });
});

describe("Google account", () => {
  it("connects through the picker, or not if the user backs out", async () => {
    const { cloud, notifier } = await setup({ signedIn: false });
    cloud.setPicker(null);
    expect(await connectGoogleAccount()).toBeNull();
    expect(getDriveBackupState().accountEmail).toBeNull();

    cloud.setPicker(ME);
    expect(await connectGoogleAccount()).toEqual(ME);
    expect(getDriveBackupState().accountEmail).toBe(ME.email);
    expect(notifier.setup).toHaveBeenCalledTimes(1);
  });

  it("starts afresh with a different account", async () => {
    const { cloud } = await setup();
    await runBackup();
    setAutoBackup(false);

    cloud.setAccount({ email: "other@example.com", name: null, photo: null });
    await getGoogleAccount();

    expect(getDriveBackupState()).toMatchObject({
      accountEmail: "other@example.com",
      fileId: null,
      lastBackupAt: null,
      autoBackup: true,
    });
  });

  it("disconnecting forgets the backup but leaves it on Drive", async () => {
    const { cloud } = await setup();
    await runBackup();

    await disconnectGoogleAccount();

    expect(cloud.api.isSignedIn()).toBe(false);
    expect(cloud.files.size).toBe(1);
    expect(getDriveBackupState()).toMatchObject({
      accountEmail: null,
      fileId: null,
      status: "idle",
    });
  });

  describe("on the server", () => {
    const userId = () => getSession(getDatabase()).userId;
    const MY_ID = `user:${ME.email}`;
    const OTHER = { email: "other@example.com", name: null, photo: null };

    it("gives the local user and everything they made the account's id", async () => {
      await setup({ signedIn: false });
      const before = userId();
      const id = addExpense(expense());
      deleteExpense(addExpense(expense()));
      addIncome({ amountPaise: 50_000, date: TODAY });
      const goal = addGoal(
        { name: "Goa", icon: "plane", color: "teal", targetPaise: 1_00_000 },
        TODAY,
      );
      addGoalEntry(goal, { amountPaise: 10_000, date: TODAY });
      const rows = countUserRows(before);
      expect(rows).toEqual({
        ledgers: 1,
        members: 1,
        expenses: 2,
        incomes: 1,
        goals: 1,
        goalEntries: 1,
      });
      const created = getUser(getDatabase(), before)!.createdAt;
      const [{ updatedAt }] = listExpenses().filter((e) => e.id === id);

      await connectGoogleAccount();

      expect(userId()).toBe(MY_ID);
      // Nothing can still point at the old user: its row is gone (foreign keys).
      expect(countUserRows(MY_ID)).toEqual(rows);
      expect(getUser(getDatabase(), before)).toBeUndefined();
      // The install date (the rating prompt reads it) and edit times stay.
      expect(getUser(getDatabase(), MY_ID)).toMatchObject({
        name: "Me",
        createdAt: created,
      });
      expect(listExpenses().find((e) => e.id === id)!.updatedAt).toEqual(
        updatedAt,
      );
    });

    it("signs in to Drive only while the server can't be reached", async () => {
      const { server } = await setup({ signedIn: false });
      const before = userId();
      server.flags.reachable = false;

      expect(await connectGoogleAccount()).toEqual(ME);

      expect(userId()).toBe(before);
      expect(await runBackup()).toEqual({ ok: true });
    });

    it("makes no account in a build without server sign-in", async () => {
      const { cloud, server } = await setup({ signedIn: false });
      const before = userId();
      cloud.flags.serverSignIn = false;

      expect(await connectGoogleAccount()).toEqual(ME);
      expect(userId()).toBe(before);
      expect(await deleteGoogleAccount()).toBe(true);
      expect(server.accounts.size).toBe(0);
    });

    it("signs out even if the server can't be told, keeping the data", async () => {
      const { cloud, server } = await setup();
      addExpense(expense());
      server.flags.reachable = false;

      await disconnectGoogleAccount();

      expect(server.session()).toBeNull();
      expect(cloud.api.isSignedIn()).toBe(false);
      expect(userId()).toBe(MY_ID);
      expect(listExpenses()).toHaveLength(1);
    });

    it("moves the data to another account signed in later", async () => {
      const { cloud } = await setup();
      addExpense(expense());
      await disconnectGoogleAccount();
      cloud.setPicker(OTHER);

      await connectGoogleAccount();

      expect(userId()).toBe(`user:${OTHER.email}`);
      expect(listExpenses()).toHaveLength(1);
      // Google gave no name, so the old one stays.
      expect(getUser(getDatabase(), userId())!.name).toBe("Me");
    });

    it("keeps the account's id after restoring a backup from before it", async () => {
      await setup({ signedIn: false });
      addExpense(expense());
      const old = exportBackup(TODAY, NOW);
      const { cloud } = await setup({ signedIn: false });
      cloud.put(old, NOW);
      await connectGoogleAccount();
      const found = await findDriveBackup();

      applyRestore(await prepareDriveRestore(found.file!));

      expect(userId()).toBe(MY_ID);
      expect(listExpenses()).toHaveLength(1);
      expect(listExpenses()[0].createdBy).toBe(MY_ID);
    });

    it("leaves a backup's user alone while signed out", async () => {
      await setup({ signedIn: false });
      const original = userId();
      const old = exportBackup(TODAY, NOW);
      await setup({ signedIn: false });

      applyRestore(await prepareRestore(old));

      expect(userId()).toBe(original);
    });
  });

  describe("deleting the account", () => {
    it("deletes it on the server", async () => {
      const { server } = await setup();
      expect(server.accounts.size).toBe(1);

      expect(await deleteGoogleAccount()).toBe(true);

      expect(server.accounts.size).toBe(0);
      expect(server.session()).toBeNull();
    });

    it("deletes nothing if the server can't be reached", async () => {
      const { cloud, server } = await setup();
      await runBackup();
      server.flags.reachable = false;

      await expect(deleteGoogleAccount()).rejects.toThrow(
        "Couldn’t delete your account right now. Try again later.",
      );

      expect(cloud.files.size).toBe(1);
      expect(server.accounts.size).toBe(1);
      expect(cloud.api.isSignedIn()).toBe(true);
    });

    it("signs in again, deletes the Drive backup and signs out", async () => {
      const { cloud } = await setup();
      await runBackup();

      expect(await deleteGoogleAccount()).toBe(true);

      expect(cloud.files.size).toBe(0);
      expect(cloud.api.isSignedIn()).toBe(false);
      expect(getDriveBackupState()).toMatchObject({
        accountEmail: null,
        fileId: null,
        lastBackupAt: null,
      });
    });

    it("deletes an old phone's backup this phone never adopted", async () => {
      const { cloud } = await setup();
      cloud.put(exportBackup(TODAY, NOW), NOW);

      expect(await deleteGoogleAccount()).toBe(true);
      expect(cloud.files.size).toBe(0);
    });

    it("changes nothing if the user backs out of the sign-in", async () => {
      const { cloud } = await setup();
      await runBackup();
      cloud.setPicker(null);

      expect(await deleteGoogleAccount()).toBe(false);

      expect(cloud.files.size).toBe(1);
      expect(cloud.api.isSignedIn()).toBe(true);
      expect(getDriveBackupState().accountEmail).toBe(ME.email);
    });

    it("deletes nothing when a different account is picked", async () => {
      const { cloud } = await setup();
      await runBackup();
      cloud.setPicker({ email: "other@example.com", name: null, photo: null });

      await expect(deleteGoogleAccount()).rejects.toThrow(
        "Nothing was deleted: you chose other@example.com, which is now signed in.",
      );

      expect(cloud.files.size).toBe(1);
      expect(getDriveBackupState()).toMatchObject({
        accountEmail: "other@example.com",
        fileId: null,
      });
    });

    it("needs a signed-in account", async () => {
      await setup({ signedIn: false });

      await expect(deleteGoogleAccount()).rejects.toThrow(
        "Sign in with Google first.",
      );
    });
  });
});
