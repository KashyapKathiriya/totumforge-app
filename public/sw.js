/*
 * Makes the app work without the network after a visit. Written by hand, registered only in production.
 * It only ever touches this site's own addresses.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") || "0";
const PREFIX = "totumforge-";
const CACHE = PREFIX + VERSION;
const SHELL = ["/", "/tools", "/pipelines", "/custom-tools", "/history", "/settings", "/guides", "/about", "/privacy", "/manifest.webmanifest", "/icon.svg"];
/** So that every list of tools opens without a network, not only the ones visited. */
const LISTS = ["ai", "calculate", "data", "design", "developer", "everyday", "files", "images", "media", "pdf", "security", "text"];
SHELL.push(...LISTS.map((id) => `/category/${id}`));
/** Files under these never change within one build. */
const FIXED = ["/_next/static/", "/vendor/"];

const UNVISITED = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark"><title>Offline · TotumForge</title>
<body style="font-family:system-ui,sans-serif;padding:24px">
<h1>This page is not saved yet</h1>
<p>You are offline. Open it once while online and it will work here. <a href="/">Go to the home page</a></p>`;

const own = (url) => url.origin === self.location.origin && url.pathname !== "/sw.js";
const storable = (response) => response.status === 200 && response.type === "basic" && !response.redirected;
const find = async (request, options) => (await caches.open(CACHE)).match(request, { ignoreVary: true, ...options });

async function store(request, response) {
  if (!storable(response)) return;
  try {
    await (await caches.open(CACHE)).put(request, response.clone());
  } catch {
    // A full disk must not break the page.
  }
}

/** Fetches one address into the cache. For a page, its scripts and styles too. */
async function keep(address) {
  const url = new URL(address, self.location.origin);
  if (!own(url) || url.searchParams.has("_rsc")) return;
  const fixed = FIXED.some((prefix) => url.pathname.startsWith(prefix));
  if (fixed && (await find(url.href))) return;
  const response = await fetch(url.href);
  if (!storable(response)) return;
  await store(url.href, response);
  if (!response.headers.get("content-type")?.startsWith("text/html")) return;
  const assets = new Set((await response.text()).match(/\/_next\/static\/[^"'\\\s)<>]+/g));
  await Promise.all([...assets].map((asset) => keep(asset).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(Promise.all(SHELL.map((url) => keep(url).catch(() => {}))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const { type, urls } = event.data ?? {};
  if (type !== "keep" || !Array.isArray(urls)) return;
  event.waitUntil(Promise.all(urls.map((url) => keep(url).catch(() => {}))));
});

/**
 * A worker takes its address from the response. A response made here has none, so the browser uses the
 * address that was asked for, with the settings that the bundler puts after the "#".
 */
const forWorker = (request, response) =>
  request.destination === "worker" ? new Response(response.body, { status: response.status, headers: response.headers }) : response;

async function cacheFirst(request) {
  const saved = await find(request);
  if (saved) return forWorker(request, saved);
  const response = await fetch(request);
  await store(request, response);
  return forWorker(request, response);
}

async function networkFirst(request) {
  const page = request.mode === "navigate";
  try {
    const response = await fetch(request);
    await store(request, response);
    return response;
  } catch (error) {
    const saved = await find(request, { ignoreSearch: page });
    if (saved) return saved;
    if (page) return new Response(UNVISITED, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !own(url) || request.headers.has("range")) return;
  // The data for moving inside the app depends on where you come from, so it is not kept.
  // Offline it fails, and the app then loads the whole page, which is kept.
  if (request.headers.has("rsc") || url.searchParams.has("_rsc")) return;
  const fixed = FIXED.some((prefix) => url.pathname.startsWith(prefix));
  event.respondWith(fixed ? cacheFirst(request) : networkFirst(request));
});
