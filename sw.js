const CACHE = "readtrack-v9";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=9",
  "./app.js?v=9",
  "./manifest.json",
  "./chapters.json?v=9",
  "./banners/black_mirror.jpg",
  "./banners/books.jpg",
  "./banners/dimension_20.jpg",
  "./banners/doctor_who.jpg",
  "./banners/sense8.jpg",
  "./banners/skins.jpg",
  "./banners/stranger_things.jpg",
  "./banners/wynonna_earp.jpg"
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
  if (e.request.method !== "GET" || e.request.url.includes("google.com")) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
