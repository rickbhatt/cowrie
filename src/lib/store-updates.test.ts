import type { UpdateInfo } from "expo-in-app-updates";

import { shouldOfferStoreUpdate } from "./store-updates";

// The native module doesn't exist under Jest.
jest.mock("expo-in-app-updates", () => ({
  checkForUpdate: jest.fn(),
  startUpdate: jest.fn(),
  addUpdateListener: jest.fn(),
}));

const flexible: UpdateInfo = {
  updateAvailable: true,
  storeVersion: "12",
  flexibleAllowed: true,
  immediateAllowed: true,
  serverPriority: 0,
  serverUpdateType: "FLEXIBLE",
};

describe("shouldOfferStoreUpdate", () => {
  it("doesn't offer when there's no update", () => {
    expect(shouldOfferStoreUpdate({ updateAvailable: false }, null)).toBe(
      false,
    );
  });

  it("offers a flexible update nobody turned down", () => {
    expect(shouldOfferStoreUpdate(flexible, null)).toBe(true);
  });

  it("doesn't offer a flexible update to the version turned down again", () => {
    expect(shouldOfferStoreUpdate(flexible, "12")).toBe(false);
  });

  it("offers a newer version than the one turned down", () => {
    expect(
      shouldOfferStoreUpdate({ ...flexible, storeVersion: "13" }, "12"),
    ).toBe(true);
  });

  it("always offers an immediate (high priority) update", () => {
    expect(
      shouldOfferStoreUpdate(
        { ...flexible, serverPriority: 4, serverUpdateType: "IMMEDIATE" },
        "12",
      ),
    ).toBe(true);
  });

  it("resumes an interrupted immediate update", () => {
    expect(
      shouldOfferStoreUpdate(
        { updateAvailable: true, updateInProgress: true },
        "12",
      ),
    ).toBe(true);
  });
});
