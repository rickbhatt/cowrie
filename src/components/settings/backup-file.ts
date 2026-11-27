import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import * as Updates from "expo-updates";
import { DevSettings } from "react-native";

/*
 * The backup file on the device: export hands the database copy to the share sheet (Save
 * to Drive, Files, …); restore lets the user pick a file and, after the swap, restarts the
 * app on the restored database. The data layer makes and checks the file.
 */

/** Opens the share sheet for a backup file. */
export async function shareBackupFile(uri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing isn’t available on this device.");
  }
  await Sharing.shareAsync(uri, {
    mimeType: "application/octet-stream",
    dialogTitle: "Save backup",
  });
}

/**
 * Lets the user pick a backup file; returns the picker's cache copy, or null if they
 * cancel. Any file can be picked: apps label .db files differently, and the data layer
 * rejects anything that isn't a backup.
 */
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "*/*",
    copyToCacheDirectory: true,
  });
  return result.canceled ? null : result.assets[0].uri;
}

/**
 * Restarts the app (after a restore swapped the database file). In release builds
 * expo-updates covers the restart with its reload screen, which is white unless told
 * otherwise: paint it in the theme's background with a brand spinner, so it blends into the
 * app on both sides.
 */
export async function restartApp(colors: {
  background: string;
  spinner: string;
}): Promise<void> {
  if (__DEV__) {
    DevSettings.reload();
    return;
  }
  try {
    await Updates.reloadAsync({
      reloadScreenOptions: {
        backgroundColor: colors.background,
        spinner: { color: colors.spinner },
        fade: true,
      },
    });
  } catch {
    DevSettings.reload();
  }
}
