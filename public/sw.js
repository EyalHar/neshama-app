// Service worker: lets the installed app open pages and reader passages already visited without a
// network connection. Pages and the reader's passage API are network-first (fresh when online, the
// saved copy when offline); Next's hashed static files are cache-first. Nothing is ever sent.
const VERSION = "v1";
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const READER = `reader-${VERSION}`; // also cleared on sign-out (Sidebar), since it holds read status
const MAX_PAGES = 40;
const MAX_PASSAGES = 80;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  const keep = new Set([STATIC, PAGES, READER]);
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

async function networkFirst(request, cacheName, max, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      await cache.delete(request); // re-insert so the newest entries are kept by trim()
      await cache.put(request, response.clone());
      trim(cacheName, max);
    }
    return response;
  } catch (err) {
    const cached = (await caches.match(request)) ?? (fallbackUrl && (await caches.match(fallbackUrl)));
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(STATIC)).put(request, response.clone());
  return response;
}

const READER_API = new Set(["/api/tanakh", "/api/tanakh/units", "/api/tanakh/weekly"]);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(cacheFirst(request));
  } else if (READER_API.has(url.pathname)) {
    event.respondWith(networkFirst(request, READER, MAX_PASSAGES));
  } else if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    // Offline, an unvisited page opens the reader, which restores its own position
    event.respondWith(networkFirst(request, PAGES, MAX_PAGES, "/tanakh"));
  }
});
