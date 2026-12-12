/* EXPRESS service worker: keeps the communication board usable offline. */
const CACHE_PREFIX = "express-shell-";
// Replaced with the build version by scripts/stamp-sw.mjs, so every build
// changes this file and browsers install the new precache.
const BUILD_VERSION = "dev";
// Set during install from the build's asset manifest. Every fetch falls back to
// caches.match(), which searches all caches, so a missing value only affects
// where new responses are stored.
let cacheName = null;

async function readManifest() {
  try {
    const response = await fetch("/asset-manifest.json", { cache: "no-store" });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// Cache the built shell and every route chunk, under a cache name that changes
// with the build. Without the version, a new build would reuse the old cache
// and offline screens would request chunks that were never cached.
async function precacheBuild() {
  const manifest = await readManifest();
  if (!manifest) return; // offline install: keep whatever is already cached
  const version =
    typeof manifest.version === "string" && manifest.version
      ? manifest.version
      : BUILD_VERSION !== "dev"
        ? BUILD_VERSION
        : "v1";
  cacheName = CACHE_PREFIX + version;
  const files = Array.isArray(manifest.files) ? manifest.files : [];
  const cache = await caches.open(cacheName);
  const shell = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/asset-manifest.json"];
  await Promise.all(
    [...shell, ...files].map(url =>
      fetch(url, { cache: "no-store" })
        .then(response => (response.ok ? cache.put(url, response) : undefined))
        .catch(() => undefined)
    )
  );
}

self.addEventListener("install", event => {
  event.waitUntil(precacheBuild().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Only remove superseded EXPRESS caches, and only when this install knows
      // the current build. Other caches are left untouched.
      if (cacheName) {
        await Promise.all(
          keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== cacheName).map(key => caches.delete(key))
        );
      }
      await self.clients.claim();
    })()
  );
});

async function store(request, response) {
  if (!response.ok) return;
  const name = cacheName ?? CACHE_PREFIX + "runtime";
  const cache = await caches.open(name);
  await cache.put(request, response.clone()).catch(() => undefined);
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // AI, speech and health endpoints must always use the network.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          void store("/", response);
          return response;
        })
        .catch(() =>
          caches.match("/").then(cached => cached ?? caches.match(request).then(fallback => fallback ?? Response.error()))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request)
        .then(response => {
          void store(request, response);
          return response;
        })
        .catch(() => Response.error());
    })
  );
});
