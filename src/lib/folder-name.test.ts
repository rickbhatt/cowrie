import { folderDisplayName } from "./folder-name";

const tree = (id: string) =>
  `content://com.android.externalstorage.documents/tree/${encodeURIComponent(id)}`;

describe("folderDisplayName", () => {
  it("names the picked folder", () => {
    expect(folderDisplayName(tree("primary:Download"))).toBe("Download");
  });

  it("uses the last folder of a nested path", () => {
    expect(folderDisplayName(tree("primary:Documents/Cowrie"))).toBe("Cowrie");
  });

  it("calls the root of internal storage by name", () => {
    expect(folderDisplayName(tree("primary:"))).toBe("Internal storage");
  });

  it("names a folder on an SD card", () => {
    expect(folderDisplayName(tree("1A2B-3C4D:Reports"))).toBe("Reports");
  });

  it("handles a provider without a volume prefix", () => {
    expect(
      folderDisplayName(
        "content://com.android.providers.downloads.documents/tree/downloads",
      ),
    ).toBe("downloads");
  });

  it("is null for a URI that isn't a folder tree", () => {
    expect(folderDisplayName("file:///data/user/0/cache/a.pdf")).toBeNull();
    expect(folderDisplayName("content://x/tree/%E0%A4%A")).toBeNull();
  });
});
