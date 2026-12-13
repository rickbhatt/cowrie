import { requireOptionalNativeModule } from "expo";

type CowrieDownloadsNative = {
  isAvailable(): boolean;
  saveToDownloads(
    sourceUri: string,
    fileName: string,
    mimeType: string,
  ): Promise<{ uri: string; name: string }>;
};

/** Null on iOS, in tests, and in a build made before the module was added. */
const native =
  requireOptionalNativeModule<CowrieDownloadsNative>("CowrieDownloads");

/** Whether files can be saved straight to Downloads (Android 10 and later). */
export function canSaveToDownloads(): boolean {
  return native?.isAvailable() ?? false;
}

/**
 * Copies a `file://` file into the phone's public Downloads folder; returns its content URI
 * and the name it was saved under. Check `canSaveToDownloads()` first.
 */
export function saveToDownloads(
  sourceUri: string,
  fileName: string,
  mimeType: string,
): Promise<{ uri: string; name: string }> {
  if (!native) {
    return Promise.reject(new Error("CowrieDownloads isn't in this build"));
  }
  return native.saveToDownloads(sourceUri, fileName, mimeType);
}
