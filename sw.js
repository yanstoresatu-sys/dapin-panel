const CACHE = "lg-shell-939da748";
const ASSETS = [
  "index.html", "dashboard.html", "device.html", "build.html", "login.html", "admins.html", "cek.html", "provision.html",
  "css/app.css", "js/config.js", "js/ui.js", "js/sha256.js", "js/app.js", "js/device.js", "js/api.js", "js/version.js", "manifest.json",
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // HANYA aset panel (satu origin) yang lewat SW — API/data Supabase TIDAK PERNAH di-cache
  if (e.request.url.indexOf(self.location.origin) !== 0) return;
  const isHtml = (e.request.headers.get("accept") || "").includes("text/html");
  if (isHtml) {
    // network-first supaya update panel selalu dapat versi baru
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match("index.html")))
  );
});
