import type { useRouter } from "expo-router";

import type { DriveFile, RestoreParams } from "@/types";

type Router = ReturnType<typeof useRouter>;

/**
 * Opens Restore for a backup found on Drive. `replace` swaps out the current screen (the
 * Drive check), so Restore is never stacked on it. `required` (right after connecting) means
 * the user must restore or skip: no Back, and Android's back twice exits the app.
 */
export function openRestore(
  router: Router,
  file: DriveFile,
  accountEmail: string,
  {
    replace = false,
    required = false,
  }: { replace?: boolean; required?: boolean } = {},
): void {
  const route = {
    pathname: "/settings/restore",
    params: {
      fileId: file.id,
      name: file.name,
      size: String(file.size),
      modifiedTime: file.modifiedTime.toISOString(),
      accountEmail,
      ...(required ? { required: "1" } : {}),
    } satisfies RestoreParams,
  } as const;
  if (replace) router.replace(route);
  else router.navigate(route);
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
 * there's none. With `afterConnect`, a backup this phone doesn't own must be restored or
 * skipped; otherwise the screen closes and the first backup starts on its own.
 */
export function openFindBackup(
  router: Router,
  { afterConnect = false }: { afterConnect?: boolean } = {},
): void {
  router.navigate({
    pathname: "/settings/find-backup",
    params: afterConnect ? { afterConnect: "1" } : {},
  });
}
