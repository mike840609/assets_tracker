import * as Sentry from "@sentry/nextjs";
import {
  beforeSend,
  beforeSendSpan,
  beforeSendTransaction,
  getSentryDist,
  getSentryEnvironment,
  getSentryRelease,
  getSentryTags,
} from "@/lib/sentry-config";

// E19 — Sentry server + edge init runs through Next.js's instrumentation hook.
// Guarded on DSN presence: with no SENTRY_DSN the SDK is never initialized, so
// captureException/captureMessage from the logger become safe no-ops and local
// dev / CI / `next build` need no Sentry account.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Unawaited on purpose: the database wakes while this cold instance boots.
    void import("@/lib/db-wake").then(({ wakeDatabase }) => wakeDatabase()).catch(() => {});
    const { log } = await import("@/lib/logger");
    const sentryStarted = performance.now();

    if (process.env.SENTRY_DSN) {
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        // Errors are always captured. Tracing is off by default (no perf budget
        // spent unless explicitly opted in via SENTRY_TRACES_SAMPLE_RATE).
        tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
        environment: getSentryEnvironment(),
        release: getSentryRelease(),
        dist: getSentryDist(),
        initialScope: { tags: getSentryTags("nodejs") },
        beforeSend,
        beforeSendTransaction,
        beforeSendSpan,
        traceLifecycle: "stream",
        enabled: true,
      });
    }

    // One line per cold boot. `fn` tells the proxy function from the page
    // function on Vercel; `sentryInitMs` is what Sentry adds to each boot.
    log.info("instrumentation.register", {
      env: process.env.NODE_ENV,
      fn: process.env.AWS_LAMBDA_FUNCTION_NAME,
      sentryInitMs: Math.round(performance.now() - sentryStarted),
    });
  }

  if (process.env.NEXT_RUNTIME === "edge" && process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
      environment: getSentryEnvironment(),
      release: getSentryRelease(),
      dist: getSentryDist(),
      initialScope: { tags: getSentryTags("edge") },
      beforeSend,
      beforeSendTransaction,
      beforeSendSpan,
      traceLifecycle: "stream",
      enabled: true,
    });
  }
}

// E19 — Next.js App Router server-error capture hook. `captureRequestError` is
// a no-op when Sentry was never initialized (no DSN), so this is safe to export
// unconditionally.
export const onRequestError = Sentry.captureRequestError;
