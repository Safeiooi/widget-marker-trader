const CACHE = "marker-widget-v2.0.3";
const widgetFiles = [
  "widget.html",
  "credits/safeiooi/index.html",
  "credits.css",
  "LICENSE",
  "GUIDE.md",
  "desk.css",
  "desk.mjs",
  "studio-view.mjs",
  "design.mjs",
  "widgets.mjs",
  "visual.mjs",
  "market.mjs",
  "intraday.mjs",
  "stocks.mjs",
  "data/seed.json",
  "data/stocks-history.json",
  "widget.webmanifest",
  "icons/favicon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/studio.svg",
  "fonts/marker-pixel.woff",
  "fonts/thai-400.woff",
  "fonts/thai-600.woff",
  "fonts/barlow-600.woff",
  "art/panda.png",
  "art/leopard.png",
  "art/forest.webp",
  "art/frost.webp",
  "art/wallpaper.webp",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(widgetFiles))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("marker-widget-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url),
    scope = new URL(self.registration.scope);
  if (
    e.request.method !== "GET" ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname)
  )
    return;
  const path = url.pathname.slice(scope.pathname.length);
  const file = /^credits\/safeiooi\/?$/.test(path) ? "credits/safeiooi/index.html" : path;
  if (!widgetFiles.includes(file)) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (!res.ok) throw Error("unavailable");
        return res;
      })
      .catch(() =>
        caches
          .match(new URL(file, scope).href)
          .then((res) => res || Response.error()),
      ),
  );
});
