import Constants from "expo-constants";
import * as StoreReview from "expo-store-review";
import { Linking, Platform } from "react-native";

import { addBreadcrumb } from "./sentry";

/*
 * Google Play ratings. `requestStoreReview` asks for Play's own in-app review sheet: Play
 * decides whether it shows at all (it has a quota) and never says whether it did or whether
 * the user rated. It only shows for installs from Play (internal testing and internal app
 * sharing included). Play's rules: never ask from a button, never ask "do you like the app?"
 * first, and not in the middle of a task. A button may only open the store listing
 * (`openStoreListing`).
 */

/** The automatic prompt runs only in Android release builds: a dev build isn't from Play. */
export const STORE_REVIEW_ENABLED = Platform.OS === "android" && !__DEV__;

const PACKAGE = Constants.expoConfig?.android?.package ?? "com.ritankar.cowrie";

/** The Play listing, opened on its reviews: the Play Store app first, then the web. */
export const STORE_LISTING_URLS = {
  app: `market://details?id=${PACKAGE}&showAllReviews=true`,
  web: `https://play.google.com/store/apps/details?id=${PACKAGE}&showAllReviews=true`,
} as const;

/**
 * Asks Play for its review sheet. Never throws: when Play can't (offline, not installed
 * from Play) it leaves a Sentry breadcrumb and nothing happens.
 */
export async function requestStoreReview(): Promise<void> {
  try {
    if (!(await StoreReview.isAvailableAsync())) return;
    await StoreReview.requestReview();
  } catch (error) {
    addBreadcrumb(
      "store-review",
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** Opens Cowrie's Play listing (Settings → About → Rate Cowrie). */
export async function openStoreListing(): Promise<void> {
  try {
    await Linking.openURL(STORE_LISTING_URLS.app);
  } catch {
    // No Play Store app: the web listing.
    await Linking.openURL(STORE_LISTING_URLS.web);
  }
}
