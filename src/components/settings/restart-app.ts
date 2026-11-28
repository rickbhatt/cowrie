import * as Updates from "expo-updates";
import { DevSettings } from "react-native";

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
