import * as StoreReview from "expo-store-review";
import { Linking } from "react-native";

import {
  openStoreListing,
  requestStoreReview,
  STORE_LISTING_URLS,
} from "./store-review";
import { addBreadcrumb } from "./sentry";

jest.mock("expo-store-review", () => ({
  isAvailableAsync: jest.fn(),
  requestReview: jest.fn(),
}));
jest.mock("./sentry", () => ({ addBreadcrumb: jest.fn() }));

const openURL = jest.spyOn(Linking, "openURL");

describe("openStoreListing", () => {
  beforeEach(() => openURL.mockReset());

  it("opens the listing's reviews in the Play Store app", async () => {
    openURL.mockResolvedValue(undefined);
    await openStoreListing();
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith(
      expect.stringMatching(
        /^market:\/\/details\?id=com\.ritankar\.cowrie[\w.]*&showAllReviews=true$/,
      ),
    );
  });

  it("falls back to the web listing", async () => {
    openURL
      .mockRejectedValueOnce(new Error("No Play Store"))
      .mockResolvedValue(undefined);
    await openStoreListing();
    expect(openURL).toHaveBeenLastCalledWith(STORE_LISTING_URLS.web);
    expect(STORE_LISTING_URLS.web).toMatch(
      /^https:\/\/play\.google\.com\/store\/apps\/details\?id=.+&showAllReviews=true$/,
    );
  });
});

describe("requestStoreReview", () => {
  it("asks Play when it can", async () => {
    jest.mocked(StoreReview.isAvailableAsync).mockResolvedValue(true);
    await requestStoreReview();
    expect(StoreReview.requestReview).toHaveBeenCalled();
  });

  it("swallows Play's errors as a breadcrumb", async () => {
    jest.mocked(StoreReview.isAvailableAsync).mockResolvedValue(true);
    jest
      .mocked(StoreReview.requestReview)
      .mockRejectedValue(new Error("ERR_STORE_REVIEW_FAILED"));
    await expect(requestStoreReview()).resolves.toBeUndefined();
    expect(addBreadcrumb).toHaveBeenCalledWith(
      "store-review",
      "ERR_STORE_REVIEW_FAILED",
    );
  });
});
