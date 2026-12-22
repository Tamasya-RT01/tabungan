// Naikkan angka versi setiap kali Anda mengunggah perubahan.
const CACHE = "jjn-v2-3";
const FILES = ["./", "index.html", "admin.html", "config.js", "manifest.json", "manifest-admin.json",
  "assets/app.css", "assets/core.js", "assets/admin.js", "assets/warga.js", "assets/pdf-report.js",
  "assets/vendor/jspdf.umd.min.js", "assets/vendor/jspdf.plugin.autotable.min.js",
  "assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2", "assets/fonts/atkinson-hyperlegible-latin-700-normal.woff2",
  "assets/fonts/bricolage-grotesque-latin-800-normal.woff2", "assets/icon.svg", "assets/icon-192.png", "assets/icon-512.png"];

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("jjn-") && x !== CACHE).map(x => caches.delete(x)))));
  self.clients.claim();
});
// Utamakan internet, pakai simpanan HP kalau sinyal hilang. API Google tidak pernah disimpan di sini.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
