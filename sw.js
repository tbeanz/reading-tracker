// Part 1 of 1
const CACHE = "readtrack-v7";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=7",
  "./app.js?v=7",
  "./manifest.json",
  "./banners/dw.jpg",
  "./banners/Purgatory%20Sign%20Wynonna%20Earp.jpg",
  "./banners/stranger_things.jpg"
];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || e.request.url.includes("https://google.com")) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
