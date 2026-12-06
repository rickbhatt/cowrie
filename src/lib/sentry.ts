import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import type { ComponentType } from "react";

/*
 * Sentry: crash and error reports, Expo Router performance traces and console logs. Only
 * preview and production builds report: dev builds (APP_VARIANT=dev) and anything served by
 * Metro (__DEV__) send nothing. It's also off until EXPO_PUBLIC_SENTRY_DSN is set (an EAS
 * environment variable). No PII: no IP address, route params or user.
 *
 * What gets reported: unhandled JS errors and promise rejections and native crashes on their
 * own; errors the app catches and recovers from through `reportError`.
 */

const variant: unknown = Constants.expoConfig?.extra?.appVariant;
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const SENTRY_ENABLED = !__DEV__ && variant !== "dev" && !!DSN;

/** Starts Sentry. Call once, before the root layout renders. */
export function initSentry(): void {
  if (!SENTRY_ENABLED) return;
  Sentry.init({
    dsn: DSN,
    environment: typeof variant === "string" ? variant : "production",
    sendDefaultPii: false,
    // A share of sessions is enough for navigation and screen-load timings.
    tracesSampleRate: 0.2,
    integrations: [
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: true }),
    ],
    enableNativeFramesTracking: true,
    // console.* output goes to Sentry Logs, next to the errors.
    enableLogs: true,
  });
  // Which EAS Update the error came from (null when running the build's embedded bundle).
  Sentry.setTags({
    "expo-update-id": Updates.updateId ?? "embedded",
    "expo-channel": Updates.channel ?? "none",
    "expo-runtime-version": Updates.runtimeVersion ?? "unknown",
  });
}

/** Wraps the root layout: touch breadcrumbs and Sentry's render profiler. */
export function wrapRoot<P extends Record<string, unknown>>(
  Root: ComponentType<P>,
): ComponentType<P> {
  return SENTRY_ENABLED ? Sentry.wrap(Root) : Root;
}

/** Thrown when feedback can't be sent because Sentry isn't set up (a dev build). */
export class FeedbackUnavailableError extends Error {
  constructor() {
    super("Feedback can't be sent from this build");
    this.name = "FeedbackUnavailableError";
  }
}

/**
 * Sends the user's feedback to Sentry (User Feedback), tagged with the app version and build
 * variant. Offline, Sentry keeps it and sends it later. Throws `FeedbackUnavailableError`
 * when Sentry isn't set up.
 */
export function captureUserFeedback({
  message,
  email,
}: {
  message: string;
  email?: string;
}): void {
  if (!SENTRY_ENABLED) throw new FeedbackUnavailableError();
  Sentry.captureFeedback({
    message,
    ...(email ? { email } : {}),
    source: "settings",
    tags: {
      "app-version": Constants.expoConfig?.version ?? "unknown",
      "app-variant": typeof variant === "string" ? variant : "production",
    },
  });
}

/** A breadcrumb for something that went wrong quietly and isn't worth an error report. */
export function addBreadcrumb(category: string, message: string): void {
  if (!SENTRY_ENABLED) return;
  Sentry.addBreadcrumb({ category, message, level: "warning" });
}

/**
 * Reports an error the app caught and recovered from (it doesn't reach Sentry on its own),
 * and logs it to the console. `context` says what was being done ("Couldn't create the
 * cycles due"). A "warning" is for side effects the user can live without (a notification
 * that didn't show): logged with console.warn, so it doesn't raise a red LogBox in dev.
 */
export function reportError(
  context: string,
  error: unknown,
  level: "error" | "warning" = "error",
): void {
  if (level === "warning") console.warn(context, error);
  else console.error(context, error);
  if (!SENTRY_ENABLED) return;
  Sentry.captureException(error, { level, tags: { context } });
}
