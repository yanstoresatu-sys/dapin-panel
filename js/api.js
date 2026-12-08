// Pembersih versi panel lama: hapus semua cache & service worker yang bukan versi sekarang
(function () {
  const V = "9", CUR = "lg-shell-v" + V;
  try {
    if (localStorage.lg_pv !== V) {
      localStorage.lg_pv = V;
      if (window.caches && caches.keys) caches.keys().then(ks => Promise.all(ks.filter(k => k !== CUR).map(k => caches.delete(k))));
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations)
        navigator.serviceWorker.getRegistrations().then(rs =>
          rs.forEach(r => { const u = (r.active && r.active.scriptURL) || ""; if (u && u.indexOf("sw.js") === -1) r.unregister(); })
        );
    }
    // tab/PWA basi vs build baru → muat ulang sekali sendiri (habis masalah tab lama)
    const sha = window.LG_VERSION && window.LG_VERSION.sha;
    if (sha) {
      const seen = sessionStorage.getItem("lg_build_seen");
      if (seen && seen !== sha) {
        sessionStorage.setItem("lg_build_seen", sha);
        sessionStorage.removeItem("lg_sw_reloaded");
        location.reload();
      } else if (!seen) sessionStorage.setItem("lg_build_seen", sha);
    }
    // SW yang menyangkut pada cache lama → cabut sendiri, bersihkan, muat ulang
    if (navigator.serviceWorker && window.caches && !sessionStorage.getItem("lg_sw_healed")) {
      fetch("sw.js?_=" + Date.now()).then(r => r.text()).then(t => {
        const m = t.match(/const CACHE = "([^"]+)"/);
        if (!m) return;
        caches.keys().then(ks => {
          if (ks.includes(m[1])) return; // cache sesuai build → sehat
          if (!navigator.serviceWorker.controller) return; // SW belum aktif → registrasi normal
          if (sessionStorage.getItem("lg_sw_healed")) return;
          sessionStorage.setItem("lg_sw_healed", "1");
          // SW menyajikan cache lama → cabut, bersihkan, muat ulang sekali
          navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister())))
            .then(() => Promise.all(ks.map(k => caches.delete(k))))
            .then(() => location.reload());
        }).catch(() => {});
      }).catch(() => {});
    }
  } catch (e) {}
})();

const CFG = window.LG_CONFIG || { SUPABASE_URL: "", ANON_KEY: "" };
const BASE = (CFG.SUPABASE_URL || "").replace(/\/$/, "");

function headers(extra = {}) {
  return Object.assign({
    "apikey": CFG.ANON_KEY,
    "Authorization": "Bearer " + CFG.ANON_KEY,
    "Content-Type": "application/json",
    "x-lg-user": sessionStorage.getItem("lg_user") || "",
  }, extra);
}

function xhrRequest(url, opts = {}) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    // bust cache (heuristik browser) untuk request GET
    let u = url;
    if ((opts.method || "GET") === "GET") u += (u.includes("?") ? "&" : "?") + "_=" + Date.now();
    x.open(opts.method || "GET", u, true);
    const h = headers(opts.headers || {});
    if (opts.noUser) delete h["x-lg-user"];
    for (const k in h) x.setRequestHeader(k, h[k]);
    x.onreadystatechange = () => {
      if (x.readyState !== 4) return;
      if (x.status >= 200 && x.status < 300) {
        const ct = x.getResponseHeader("content-type") || "";
        if (ct.includes("application/json")) {
          try { resolve(JSON.parse(x.responseText)); } catch (e) { resolve(x.responseText); }
        } else if (x.status === 204) {
          resolve(null);
        } else {
          resolve(x.responseText);
        }
      } else {
        reject(new Error(x.responseText || x.statusText || ("HTTP " + x.status)));
      }
    };
    x.onerror = () => reject(new Error("Network error (XHR)"));
    x.ontimeout = () => reject(new Error("Timeout"));
    x.timeout = 30000;
    x.send(opts.body ? JSON.stringify(opts.body) : null);
  });
}

async function request(path, opts = {}) {
  const url = path.startsWith("http") ? path : BASE + path;
  const h = headers(opts.headers || {});
  if (opts.noUser) delete h["x-lg-user"];
  // Try fetch first, fallback to XHR
  try {
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers: h,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || res.statusText);
    }
    if (res.status === 204) return null;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) return res.json();
    return res.text();
  } catch (e) {
    // fallback to XHR
    try {
      return await xhrRequest(url, opts);
    } catch (e2) {
      throw new Error(e.message || e2.message || "Failed to fetch");
    }
  }
}

function api(path, opts) {
  if (typeof path === "string" && (opts === undefined || (opts && !opts.method))) {
    return request(path, Object.assign({ method: "GET" }, opts || {}));
  }
  return request(path, opts || {});
}
api.guard = function() {
  if (!sessionStorage.getItem("lg_session")) location.href = "login.html";
};
api.get = function(path) { return request(path, { method: "GET" }); };
api.post = function(path, body) { return request(path, { method: "POST", body, headers: { "Prefer": "return=representation" } }); };
api.patch = function(path, body) { return request(path, { method: "PATCH", body }); };
api.delete = function(path) { return request(path, { method: "DELETE" }); };
api.fn = function(name, body) { return request(`/functions/v1/${name}`, { method: "POST", body, noUser: true }); };

function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

window.esc = esc;
window.LG = { api, esc, BASE, request };
window.api = api;
