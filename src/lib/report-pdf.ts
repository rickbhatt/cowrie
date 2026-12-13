import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import type { ReportFontWeight, ReportHtmlAssets } from "@/types";

import {
  canSaveToDownloads,
  saveToDownloads,
} from "../../modules/cowrie-downloads";

import { folderDisplayName } from "./folder-name";

/*
 * Export's Download and Share, on the device: print the report's HTML to a PDF in the
 * cache, under the name the Export screen shows, then save it to Downloads or hand it to
 * the share sheet. Downloads is written straight through MediaStore (Android 10+, the
 * local `cowrie-downloads` module); older phones pick a folder instead, since Android 11+
 * won't let the folder picker take Download itself.
 */

const FONT_MODULES: Record<ReportFontWeight, number> = {
  600: require("@/assets/fonts/Manrope-SemiBold.ttf"),
  700: require("@/assets/fonts/Manrope-Bold.ttf"),
  800: require("@/assets/fonts/Manrope-ExtraBold.ttf"),
};
const LOGO_MODULE: number = require("@/assets/images/cowrie_logo.png");

/** A4 in points: expo-print's page size (its default is US Letter). */
const A4 = { width: 595, height: 842 };

async function readBase64(module: number): Promise<string> {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) throw new Error(`Couldn't load asset ${asset.name}`);
  return new File(asset.localUri).base64();
}

let assets: Promise<ReportHtmlAssets> | null = null;

/** The logo and Manrope TTFs as base64 for `renderReportHtml`, read once per app run. */
export function loadReportAssets(): Promise<ReportHtmlAssets> {
  assets ??= (async () => {
    const [logo, w600, w700, w800] = await Promise.all([
      readBase64(LOGO_MODULE),
      readBase64(FONT_MODULES[600]),
      readBase64(FONT_MODULES[700]),
      readBase64(FONT_MODULES[800]),
    ]);
    return {
      logoDataUri: `data:image/png;base64,${logo}`,
      fonts: { 600: w600, 700: w700, 800: w800 },
    };
  })();
  // A failed read is tried again next time.
  assets.catch(() => {
    assets = null;
  });
  return assets;
}

/** An empty cache folder for the PDF (the last export's file is cleared first). */
function freshExportFolder(): Directory {
  const folder = new Directory(Paths.cache, "pdf-export");
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return folder;
}

/** Prints `html` to an A4 PDF in the cache named `fileName`; returns the file. */
export async function printReportPdf(html: string, fileName: string): Promise<File> {
  const { uri } = await Print.printToFileAsync({ html, ...A4 });
  const target = new File(freshExportFolder(), fileName);
  new File(uri).moveSync(target);
  return target;
}

export { canSaveToDownloads };

/** Saves `pdf` to the phone's Downloads folder; returns the name it was saved under. */
export async function savePdfToDownloads(pdf: File): Promise<string> {
  const saved = await saveToDownloads(pdf.uri, pdf.name, "application/pdf");
  return saved.name;
}

/** Whether the user closed Android's folder picker without picking one. */
function isPickerCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
}

/**
 * Below Android 10: saves `pdf` to a folder the user picks; the picker opens at `startUri` (the last folder
 * picked) when there's one. Returns the folder's URI and name, or null when the picker was
 * closed. A file of the same name in that folder is kept: Android adds " (1)" to this one.
 */
export async function savePdfToFolder(
  pdf: File,
  startUri: string | null,
): Promise<{ folderUri: string; folderName: string } | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync(startUri ?? undefined);
  } catch (error) {
    if (isPickerCancelled(error)) return null;
    throw error;
  }
  const target = folder.createFile(pdf.name, "application/pdf");
  await target.write(await pdf.bytes());
  return {
    folderUri: folder.uri,
    folderName: folderDisplayName(folder.uri) ?? folder.name,
  };
}

/** Opens the share sheet for `pdf`. */
export async function sharePdf(pdf: File, title: string): Promise<void> {
  await Sharing.shareAsync(pdf.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: title,
  });
}
