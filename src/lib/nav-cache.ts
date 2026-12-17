// Mirrors the message handler in public/sw.js.
const PURGE_MESSAGE = "astt:purge-nav-cache";
// Long enough for a sleeping worker to start and clear Cache Storage, short
// enough that a worker that never replies (an older version) barely delays.
const PURGE_LIMIT_MS = 1000;

/**
 * Drops every page the service worker cached, so the next navigation cannot be
 * answered with one. Call it before a reload that must not show a cached page
 * (the locale or the whole data set just changed). Resolves once the worker
 * confirms, at once without a worker, and after PURGE_LIMIT_MS at the latest.
 */
export function purgeNavCache(limitMs = PURGE_LIMIT_MS): Promise<void> {
  const purged = new Promise<void>((resolve) => {
    const container = navigator.serviceWorker;
    if (!container) return resolve();
    container.getRegistration().then(
      (registration) => {
        const worker = registration?.active;
        if (!worker) return resolve();
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        worker.postMessage(PURGE_MESSAGE, [channel.port2]);
      },
      () => resolve(),
    );
  });
  const limit = new Promise<void>((resolve) => setTimeout(resolve, limitMs));
  return Promise.race([purged, limit]);
}
