import { captureUserFeedback } from "@/lib/sentry";

/**
 * Sends feedback written in Settings → Feedback to the developer (Sentry User Feedback; an
 * alert rule emails it). Only what the user typed, the app version and the build variant go:
 * never expenses or other money data. Throws when it can't be sent from this build.
 */
export function sendFeedback({
  message,
  email,
}: {
  message: string;
  email?: string;
}): void {
  const text = message.trim();
  if (!text) throw new RangeError("Feedback is empty");
  const reply = email?.trim();
  captureUserFeedback({ message: text, email: reply || undefined });
}
