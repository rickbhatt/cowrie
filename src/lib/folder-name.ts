/**
 * A folder's name for the "PDF saved to Download" snackbar, from the URI Android's folder
 * picker returns: `content://…/tree/primary%3ADownload%2FCowrie` → "Cowrie". The root of
 * a storage volume (`primary:`) reads "Internal storage". Null when the URI isn't one.
 */
export function folderDisplayName(uri: string): string | null {
  const tree = /\/tree\/([^/?#]+)/.exec(uri)?.[1];
  if (!tree) return null;
  let id: string;
  try {
    id = decodeURIComponent(tree);
  } catch {
    return null;
  }
  const path = id.includes(":") ? id.slice(id.indexOf(":") + 1) : id;
  const name = path.split("/").filter(Boolean).pop();
  if (name) return name;
  return id.startsWith("primary:") ? "Internal storage" : null;
}
