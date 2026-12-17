const STATIC_CACHE = "astt-static-v1";
const STATIC_CACHE_PREFIX = "astt-static-";
// v3: pages cached by older builds cannot hear the revalidation message, so they
// would be served stale and never refreshed. Dropping them costs one cold start.
const NAV_CACHE = "astt-nav-v3";
const NAV_CACHE_PREFIX = "astt-nav-";
const OFFLINE_URL = "/offline";
// Network first, then the cached copy: for reloads and for pages that cannot
// refresh a cached copy in place (see canRefreshInPlace).
const NAV_TIMEOUT_MS = 3000;
// With no cached copy of the route, the only stand-in is the offline page, which
// tells the user they are disconnected. Wait long before claiming that, so a slow
// but working response (cold start, heavy query) is not replaced by it, while a
// connection that hangs forever still ends somewhere. The same bound stops a
// background revalidation from spinning the page's refresh indicator forever.
const NAV_OFFLINE_TIMEOUT_MS = 15000;
const NAV_STATE_MESSAGE = "astt:nav-state";
// Set by src/proxy.ts on signed-in app pages, whose layout mounts
// CachedPageRefresh: only those can refresh a cached copy in place.
const REFRESHABLE_HEADER = "x-astt-refreshable";
// ponytail: age bound stands in for build-id cache busting. Cached HTML points at
// build-specific /_next chunks, so a very old copy is worse than the offline page.
// Swap for the real build id in the cache name if deploys get more frequent.
const NAV_MAX_AGE_MS = 24 * 60 * 60 * 1000;
let navCacheGeneration = 0;
let navCacheOperations = Promise.resolve();

function enqueueNavCacheOperation(operation) {
  const next = navCacheOperations.then(operation, operation);
  navCacheOperations = next.catch(() => {});
  return next;
}

// Pages answered from the cache while a fresh copy is fetched, keyed by the id of
// the window each navigation creates, so two tabs on one URL never share an
// answer. The page asks once it has hydrated and whichever side is ready second
// replies, so the outcome is never lost to a page that has not mounted its
// listener yet.
// ponytail: an entry whose page never asks lives until the worker stops.
const revalidations = new Map();

function settleRevalidation(clientId, state) {
  const entry = revalidations.get(clientId);
  if (!entry) return;
  if (!entry.client) {
    entry.state = state;
    return;
  }
  entry.client.postMessage({ type: NAV_STATE_MESSAGE, state });
  revalidations.delete(clientId);
}

function answerRevalidation(client) {
  const entry = client && revalidations.get(client.id);
  if (!entry) return;
  if (entry.state) {
    client.postMessage({ type: NAV_STATE_MESSAGE, state: entry.state });
    revalidations.delete(client.id);
    return;
  }
  entry.client = client;
  client.postMessage({ type: NAV_STATE_MESSAGE, state: "pending" });
}

// Bypasses the HTTP cache and refuses redirects, so a middleware bounce
// (expired demo, login) can never be stored under the /offline key.
async function precacheOfflinePage() {
  try {
    const response = await fetch(new Request(OFFLINE_URL, { cache: "reload" }));
    if (!response.ok || response.redirected || response.status !== 200) return;
    const cache = await caches.open(NAV_CACHE);
    await cache.put(OFFLINE_URL, response);
  } catch {}
}

self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      self.skipWaiting();
      await precacheOfflinePage();
    })(),
  ),
);

self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              (name.startsWith(STATIC_CACHE_PREFIX) || name.startsWith(NAV_CACHE_PREFIX)) &&
              name !== STATIC_CACHE &&
              name !== NAV_CACHE,
          )
          .map((name) => caches.delete(name)),
      );
      await evictStaleNavEntries();
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {}
      }
      // Retry: a transient failure during install would otherwise leave this
      // service worker version with no offline fallback for its whole lifetime.
      await precacheOfflinePage();
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("message", (event) => {
  if (event.data === "astt:purge-nav-cache") {
    // A page about to reload waits for this reply, so answer even on failure.
    const reply = () => event.ports?.[0]?.postMessage("astt:nav-cache-purged");
    event.waitUntil(caches.open(NAV_CACHE).then(purgeNavCache).then(reply, reply));
  } else if (event.data?.type === "astt:nav-ready") {
    answerRevalidation(event.source);
  }
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.svg" ||
    pathname === "/apple-icon"
  );
}

function isNavigationRequest(request) {
  if (request.method !== "GET" || request.mode !== "navigate") return false;
  const url = new URL(request.url);
  // /api/* can be reached by a top-level navigation (exports, opened in a new
  // tab); those are not app shells and must never enter the navigation cache.
  return url.origin === self.location.origin && !url.pathname.startsWith("/api/");
}

function isCacheableRequest(request) {
  if (request.method !== "GET") return false;
  if (request.destination === "document" || request.mode === "navigate") return false;
  const url = new URL(request.url);
  return url.origin === self.location.origin && isStaticAsset(url.pathname);
}

async function refreshStaticAsset(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cacheResponse = response.clone();
    caches
      .open(STATIC_CACHE)
      .then((c) => c.put(request, cacheResponse))
      .catch(() => {});
  }
  return response;
}

// Everything but the offline page: that entry is the last-resort fallback and
// is re-fetched only on install/activate.
function purgeNavCache(cache) {
  navCacheGeneration += 1;
  return enqueueNavCacheOperation(async () => {
    const requests = await cache.keys();
    await Promise.all(
      requests
        .filter((request) => new URL(request.url).pathname !== OFFLINE_URL)
        .map((request) => cache.delete(request)),
    );
  });
}

// Entries past NAV_MAX_AGE_MS can never be served again, so collect them here
// instead of leaving them to occupy the origin's storage quota. Activate is the
// natural place: it already runs the cache GC and fires once per worker version.
async function evictStaleNavEntries() {
  const cache = await caches.open(NAV_CACHE);
  const requests = await cache.keys();
  await Promise.all(
    requests.map(async (request) => {
      if (new URL(request.url).pathname === OFFLINE_URL) return;
      const cached = await cache.match(request);
      if (cached && !isFresh(cached)) await cache.delete(request);
    }),
  );
}

function isCacheableNavResponse(response) {
  return Boolean(
    response &&
    response.ok &&
    response.status === 200 &&
    response.type === "basic" &&
    !response.redirected,
  );
}

function isFresh(response) {
  const date = response.headers?.get?.("date");
  if (!date) return true;
  const time = Date.parse(date);
  return !Number.isFinite(time) || Date.now() - time < NAV_MAX_AGE_MS;
}

function cacheNavigation(event, cache, response, generation) {
  if (!isCacheableNavResponse(response)) return;
  // waitUntil, not fire-and-forget: the browser is free to kill the worker as
  // soon as respondWith settles, which on mobile drops the write.
  const request = event.request;
  const cacheResponse = response.clone();
  event.waitUntil(
    enqueueNavCacheOperation(async () => {
      if (generation !== navCacheGeneration) return;
      await cache.put(request, cacheResponse);
    }).catch(() => {}),
  );
}

function isRedirect(response) {
  return (
    response.type === "opaqueredirect" ||
    response.redirected ||
    (response.status >= 300 && response.status < 400)
  );
}

// What the page should do about its cached copy: refresh into the stored fresh
// one, reload because the server now redirects (signed out, demo expired), or
// keep showing it (offline, server error, signed out in another tab meanwhile).
async function storeRevalidated(request, cache, response, generation) {
  if (!response) return "kept";
  if (isCacheableNavResponse(response)) {
    // "fresh" only once stored: a refresh across a deploy turns into a full
    // navigation, which has to find the new build here, not the old one again.
    const stored = await enqueueNavCacheOperation(async () => {
      if (generation !== navCacheGeneration) return false;
      await cache.put(request, response);
      return true;
    }).catch(() => false);
    return stored ? "fresh" : "kept";
  }
  if (!isRedirect(response)) return "kept";
  // A copy that cannot be dropped would answer the reload again, and again.
  const dropped = await cache.delete(request).then(
    () => true,
    () => false,
  );
  return dropped ? "reload" : "kept";
}

async function revalidateNavigation(event, cache, response, generation) {
  const clientId = event.resultingClientId;
  const timer = setTimeout(() => settleRevalidation(clientId, "kept"), NAV_OFFLINE_TIMEOUT_MS);
  const fresh = await response.catch(() => undefined);
  const state = await storeRevalidated(event.request, cache, fresh, generation);
  clearTimeout(timer);
  settleRevalidation(clientId, state);
}

// Show the last copy first only when the page can refresh it in place (a
// signed-in app page), the navigation names the window to tell (Safari 16+),
// and the user did not ask for the network by reloading.
function canRefreshInPlace(event, cached) {
  const mode = event.request.cache;
  return Boolean(
    event.resultingClientId &&
    cached.headers?.get?.(REFRESHABLE_HEADER) &&
    mode !== "reload" &&
    mode !== "no-cache",
  );
}

// Serves `cached` if the network has not answered within `timeoutMs`, but lets
// the slow request run to completion so the cache still warms — otherwise a
// permanently slow connection is pinned to stale data forever.
function raceWithTimeout(event, network, cached, timeoutMs) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      event.waitUntil(network.catch(() => {}));
      resolve(cached);
    }, timeoutMs);
    network.then(
      (response) => {
        clearTimeout(timer);
        resolve(response);
      },
      () => {
        clearTimeout(timer);
        resolve(cached);
      },
    );
  });
}

async function handleNavigation(event) {
  const generation = navCacheGeneration;
  const cache = await caches.open(NAV_CACHE);
  // Landing on /login means there is no session anymore, so the rendered
  // balances still sitting in the cache must not outlive it.
  const isLogin = new URL(event.request.url).pathname === "/login";
  if (isLogin) event.waitUntil(purgeNavCache(cache));

  try {
    // The preload promise rejects on network error; without the catch it would
    // escape this try and take the whole offline fallback with it.
    const response = event.preloadResponse
      .catch(() => undefined)
      .then((preload) => preload ?? fetch(event.request));
    const cached = isLogin ? undefined : await cache.match(event.request);
    const usable = cached && isFresh(cached) ? cached : undefined;
    if (usable && canRefreshInPlace(event, usable)) {
      // Stale-while-revalidate: a cold server start takes seconds, so the page
      // shows its last copy at once and refreshes when the fresh one is stored.
      revalidations.set(event.resultingClientId, {});
      event.waitUntil(revalidateNavigation(event, cache, response, generation));
      return usable;
    }
    const network = response.then((fresh) => {
      if (!isLogin) cacheNavigation(event, cache, fresh, generation);
      return fresh;
    });
    if (usable) return await raceWithTimeout(event, network, usable, NAV_TIMEOUT_MS);
    const offline = await cache.match(OFFLINE_URL);
    if (!offline) return await network;
    return await raceWithTimeout(event, network, offline, NAV_OFFLINE_TIMEOUT_MS);
  } catch {
    const cached = isLogin ? undefined : await cache.match(event.request);
    if (cached && isFresh(cached)) return cached;
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    if (cached) return cached;
    throw new Error("offline and no cache");
  }
}

self.addEventListener("fetch", (event) => {
  if (isCacheableRequest(event.request)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(event.request);
        if (cached) {
          refreshStaticAsset(event.request).catch(() => {});
          return cached;
        }
        return refreshStaticAsset(event.request);
      })(),
    );
    return;
  }
  if (isNavigationRequest(event.request)) {
    event.respondWith(handleNavigation(event));
  }
});
