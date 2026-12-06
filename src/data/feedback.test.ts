import { captureUserFeedback } from "@/lib/sentry";

import { sendFeedback } from "./feedback";

jest.mock("@/lib/sentry", () => ({ captureUserFeedback: jest.fn() }));

const capture = jest.mocked(captureUserFeedback);

describe("sendFeedback", () => {
  beforeEach(() => capture.mockReset());

  it("sends the trimmed message and email", () => {
    sendFeedback({ message: "  Love it \n", email: " me@example.com " });
    expect(capture).toHaveBeenCalledWith({
      message: "Love it",
      email: "me@example.com",
    });
  });

  it("leaves out an empty email", () => {
    sendFeedback({ message: "Hi", email: "  " });
    expect(capture).toHaveBeenCalledWith({ message: "Hi", email: undefined });
  });

  it("refuses an empty message", () => {
    expect(() => sendFeedback({ message: "   " })).toThrow(RangeError);
    expect(capture).not.toHaveBeenCalled();
  });

  it("passes on a failure to send", () => {
    capture.mockImplementation(() => {
      throw new Error("No Sentry");
    });
    expect(() => sendFeedback({ message: "Hi" })).toThrow("No Sentry");
  });
});
