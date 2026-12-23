const CACHE = "readtrack-v14";
const ASSETS = ["./", "./index.html", "./style.css?v=14", "./app.js?v=14", "./manifest.json"];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || e.request.url.includes("google") || e.request.url.includes("chapters.json")) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});