import * as TaskManager from "expo-task-manager";

import { autoBackupIfDue } from "@/data";
import { prepareCore } from "@/db/prepare";

import {
  registerBackupTaskAsync,
  unregisterBackupTaskAsync,
} from "../../modules/cowrie-backup-scheduler";
import {
  BACKGROUND_BACKUP_TASK,
  scheduleBackgroundBackup,
} from "./background-backup";
import { reportError } from "./sentry";

// The native modules don't exist under Jest.
jest.mock("../../modules/cowrie-backup-scheduler", () => ({
  registerBackupTaskAsync: jest.fn(async () => {}),
  unregisterBackupTaskAsync: jest.fn(async () => {}),
}));
jest.mock("expo-task-manager", () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(async () => false),
}));
jest.mock("@/data", () => ({
  autoBackupIfDue: jest.fn(async () => {}),
  useDriveBackup: jest.fn(),
}));
jest.mock("@/db/prepare", () => ({ prepareCore: jest.fn(async () => {}) }));
jest.mock("./sentry", () => ({ reportError: jest.fn() }));

const isRegistered = jest.mocked(TaskManager.isTaskRegisteredAsync);
const register = jest.mocked(registerBackupTaskAsync);
const unregister = jest.mocked(unregisterBackupTaskAsync);

// Captured before beforeEach clears the mocks: the file defines the task once, at load.
const [definedName, runTask] = jest.mocked(TaskManager.defineTask).mock
  .calls[0] as [string, () => Promise<void>];

beforeEach(() => jest.clearAllMocks());

describe("background backup task", () => {
  it("is defined when the file loads", () => {
    expect(definedName).toBe(BACKGROUND_BACKUP_TASK);
  });

  it("opens the data layer, then runs the daily auto backup check", async () => {
    await runTask();
    expect(prepareCore).toHaveBeenCalled();
    expect(autoBackupIfDue).toHaveBeenCalled();
  });

  it("reports a failed run instead of throwing", async () => {
    jest.mocked(autoBackupIfDue).mockRejectedValueOnce(new Error("boom"));
    await expect(runTask()).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalled();
  });
});

describe("scheduleBackgroundBackup", () => {
  it("schedules the charging job every 12 hours and the alarm at 11 pm", async () => {
    await scheduleBackgroundBackup(true);
    expect(register).toHaveBeenCalledWith(BACKGROUND_BACKUP_TASK, {
      chargingIntervalMinutes: 720,
      alarmHour: 23,
      alarmMinute: 0,
    });
  });

  it("registers again on every launch, to update the schedule", async () => {
    await scheduleBackgroundBackup(true);
    await scheduleBackgroundBackup(true);
    expect(register).toHaveBeenCalledTimes(2);
    expect(isRegistered).not.toHaveBeenCalled();
  });

  it("cancels it when turned off", async () => {
    isRegistered.mockResolvedValueOnce(true);
    await scheduleBackgroundBackup(false);
    expect(unregister).toHaveBeenCalledWith(BACKGROUND_BACKUP_TASK);
  });

  it("does nothing when turned off and not scheduled", async () => {
    isRegistered.mockResolvedValueOnce(false);
    await scheduleBackgroundBackup(false);
    expect(unregister).not.toHaveBeenCalled();
  });
});
