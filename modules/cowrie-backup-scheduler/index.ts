import { requireOptionalNativeModule } from "expo";

type BackupScheduleOptions = {
  /** Minutes between runs of the job that needs the phone charging and online. */
  chargingIntervalMinutes: number;
  /** The daily alarm's time of day, phone time. */
  alarmHour: number;
  alarmMinute: number;
};

type CowrieBackupSchedulerNative = {
  registerTaskAsync(
    taskName: string,
    options: BackupScheduleOptions,
  ): Promise<void>;
  unregisterTaskAsync(taskName: string): Promise<void>;
};

/** Null in tests and in a build made before the module was added. */
const native = requireOptionalNativeModule<CowrieBackupSchedulerNative>(
  "CowrieBackupScheduler",
);

/**
 * Runs a task defined with expo-task-manager while the app is closed: from a job that needs
 * the phone charging and online, and from a daily alarm. Registering again updates the
 * schedule. Does nothing in a build without the module.
 */
export async function registerBackupTaskAsync(
  taskName: string,
  options: BackupScheduleOptions,
): Promise<void> {
  await native?.registerTaskAsync(taskName, options);
}

/** Cancels both triggers. */
export async function unregisterBackupTaskAsync(
  taskName: string,
): Promise<void> {
  await native?.unregisterTaskAsync(taskName);
}
