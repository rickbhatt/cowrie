import type { useRouter } from "expo-router";

import type { DriveFile, RestoreParams } from "@/types";

type Router = ReturnType<typeof useRouter>;

/**
 * Opens Restore for a backup found on Drive. `replace` swaps out the current screen (the
 * Drive check), so Restore is never stacked on it.
 */
export function openRestore(
  router: Router,
  file: DriveFile,
  accountEmail: string,
  { replace = false }: { replace?: boolean } = {},
): void {
  const route = {
    pathname: "/settings/restore",
    params: {
      fileId: file.id,
      name: file.name,
      size: String(file.size),
      modifiedTime: file.modifiedTime.toISOString(),
      accountEmail,
    } satisfies RestoreParams,
  } as const;
  if (replace) router.replace(route);
  else router.push(route);
}

/** Restore's params back as the Drive file. */
export function fileFromParams(params: RestoreParams): DriveFile {
  return {
    id: params.fileId,
    name: params.name,
    size: Number(params.size),
    modifiedTime: new Date(params.modifiedTime),
  };
}

/**
 * Opens the full-screen Drive check: it hands over to Restore if a backup is found, or says
 * there's none. With `offerBackup` (right after connecting), "none" offers to back up now.
 */
export function openFindBackup(
  router: Router,
  { offerBackup = false }: { offerBackup?: boolean } = {},
): void {
  router.push({
    pathname: "/settings/find-backup",
    params: offerBackup ? { offerBackup: "1" } : {},
  });
}
