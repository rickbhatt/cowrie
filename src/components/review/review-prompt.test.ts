import { act, renderHook } from "@testing-library/react-native";

import {
  getReviewPromptState,
  getSeenAnnouncements,
  recordReviewPromptAsked,
  takeSavedCycleMoment,
} from "@/data";
import { screenIsFree } from "@/lib/screen-free";
import { requestStoreReview } from "@/lib/store-review";
import { useLaunchSheetsStore } from "@/stores/launch-sheets.store";

import { askForReviewIfDue, useReviewPrompt } from "./review-prompt";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
jest.mock("@/components/announcements/content", () => ({
  ANNOUNCEMENTS: [
    { id: "goals", title: "Goals", points: [], forNewUsers: false },
  ],
}));
jest.mock("@/data", () => ({
  getReviewPromptState: jest.fn(),
  getSeenAnnouncements: jest.fn(),
  recordReviewPromptAsked: jest.fn(),
  takeSavedCycleMoment: jest.fn(),
  useToday: () => "2026-12-20",
}));
jest.mock("@/lib/screen-free", () => ({ screenIsFree: jest.fn() }));
jest.mock("@/lib/sentry", () => ({ reportError: jest.fn() }));
jest.mock("@/lib/store-review", () => ({
  STORE_REVIEW_ENABLED: true,
  requestStoreReview: jest.fn(() => Promise.resolve()),
}));

const TODAY = "2026-12-20";
const order: string[] = [];

beforeEach(() => {
  jest.clearAllMocks();
  order.length = 0;
  jest.mocked(screenIsFree).mockReturnValue(true);
  jest.mocked(getSeenAnnouncements).mockReturnValue(["goals"]);
  jest.mocked(takeSavedCycleMoment).mockReturnValue(true);
  jest.mocked(getReviewPromptState).mockReturnValue({
    firstLaunch: "2026-11-01",
    expenseCount: 50,
    lastAskedOn: null,
    askCount: 0,
  });
  jest
    .mocked(recordReviewPromptAsked)
    .mockReset()
    .mockImplementation(() => void order.push("record"));
  jest
    .mocked(requestStoreReview)
    .mockReset()
    .mockImplementation(async () => void order.push("request"));
  useLaunchSheetsStore.setState({
    announcementShown: false,
    updateOffered: false,
  });
});

describe("askForReviewIfDue", () => {
  it("saves the ask, then asks Play", () => {
    expect(askForReviewIfDue("cycle-saved", TODAY)).toBe(true);
    expect(recordReviewPromptAsked).toHaveBeenCalledWith(TODAY);
    expect(order).toEqual(["record", "request"]);
  });

  it("doesn't ask while the screen is busy, and keeps the moment", () => {
    jest.mocked(screenIsFree).mockReturnValue(false);
    expect(askForReviewIfDue("cycle-saved", TODAY)).toBe(false);
    expect(takeSavedCycleMoment).not.toHaveBeenCalled();
    expect(requestStoreReview).not.toHaveBeenCalled();
  });

  it("doesn't ask while an announcement is due", () => {
    jest.mocked(getSeenAnnouncements).mockReturnValue([]);
    expect(askForReviewIfDue("goal-reached", TODAY)).toBe(false);
    expect(requestStoreReview).not.toHaveBeenCalled();
  });

  it("doesn't ask on a launch that showed announcements or Play's update sheet", () => {
    useLaunchSheetsStore.setState({ announcementShown: true });
    expect(askForReviewIfDue("goal-reached", TODAY)).toBe(false);
    useLaunchSheetsStore.setState({
      announcementShown: false,
      updateOffered: true,
    });
    expect(askForReviewIfDue("goal-reached", TODAY)).toBe(false);
    expect(requestStoreReview).not.toHaveBeenCalled();
  });

  it("needs a cycle that closed with savings for the Home moment", () => {
    jest.mocked(takeSavedCycleMoment).mockReturnValue(false);
    expect(askForReviewIfDue("cycle-saved", TODAY)).toBe(false);
    // A reached goal doesn't look at cycles.
    expect(askForReviewIfDue("goal-reached", TODAY)).toBe(true);
  });

  it("follows the rule", () => {
    jest.mocked(getReviewPromptState).mockReturnValue({
      firstLaunch: "2026-12-15",
      expenseCount: 50,
      lastAskedOn: null,
      askCount: 0,
    });
    expect(askForReviewIfDue("goal-reached", TODAY)).toBe(false);
    expect(recordReviewPromptAsked).not.toHaveBeenCalled();
  });
});

describe("useReviewPrompt", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

  it("waits for a free screen, then checks once", async () => {
    jest.mocked(screenIsFree).mockReturnValue(false);
    await renderHook(() => useReviewPrompt());
    await wait(3000);
    expect(requestStoreReview).not.toHaveBeenCalled();
    jest.mocked(screenIsFree).mockReturnValue(true);
    await wait(1500);
    expect(requestStoreReview).toHaveBeenCalledTimes(1);
    await wait(6000);
    expect(requestStoreReview).toHaveBeenCalledTimes(1);
  });
});
