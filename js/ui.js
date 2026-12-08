const LG_ICONS = {
  logo: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L4 5.5V11c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V5.5L12 2z" fill="#fff" fill-opacity="0.95"/><path d="M10.1 12.4l-1.8-1.8a.9.9 0 10-1.3 1.3l2.5 2.5c.35.35.92.35 1.27 0l4.7-4.7a.9.9 0 10-1.27-1.27l-4.1 4.07z" fill="#6366f1"/></svg>',
  device: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.8h3"/></svg>',
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.5l9-9 9 9"/><path d="M5.5 10.5V21h13V10.5"/><path d="M10 21v-6h4v6"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v5.5c0 5.2-3.3 8.5-8 10-4.7-1.5-8-4.8-8-10V6l8-3z"/><path d="M9.5 12.2v-1.7a2.5 2.5 0 015 0v1.7"/><rect x="8.5" y="12.2" width="7" height="5.3" rx="1.2"/></svg>',
  admins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.8 20c.6-3.1 3.1-5 6.2-5s5.6 1.9 6.2 5"/><path d="M16.4 4.9a3.4 3.4 0 010 6.2M17.8 15.4c2 .7 3.2 2.2 3.6 4.6"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2h6.5a2 2 0 002-2v-2"/><path d="M9 12h11M17 9l3 3-3 3"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-3.8-3.8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-3.4 3.5-5.4 7-5.4s6.3 2 7 5.4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5.5" y="10.5" width="13" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="7" width="17" height="13.5" rx="2.5"/><path d="M3.5 7l2-3h13l2 3M12 7v13.5"/></svg>',
};

// Inject shared sidebar + mobile drawer into .app-layout
function LGShell(active, user) {
  const layout = document.querySelector(".app-layout");
  if (!layout) return;
  const role = sessionStorage.getItem("lg_role") || "admin";
  const uname = user || sessionStorage.getItem("lg_user") || "admin";
  const menu = `
    <div class="nav-section">Menu</div>
    <a href="index.html" class="${active === "perangkat" ? "active" : ""}">${LG_ICONS.device}Perangkat</a>
    <a href="dashboard.html" class="${active === "dashboard" ? "active" : ""}">${LG_ICONS.dash}Dashboard</a>
    <a href="build.html" class="${active === "build" ? "active" : ""}">${LG_ICONS.code}Buat Kode</a>
    <a href="provision.html" class="${active === "provisioning" ? "active" : ""}">${LG_ICONS.lock}Provisioning</a>
    <a href="admins.html" class="${active === "admins" ? "active" : ""}">${LG_ICONS.admins}Admins</a>
    <div class="nav-user">
      <div class="av">${esc(uname.charAt(0).toUpperCase())}</div>
      <div class="who"><b>${esc(uname)}</b><span>${esc(role)}</span></div>
    </div>
    <button id="logout" class="logout">${LG_ICONS.out}Keluar</button>`;
  layout.insertAdjacentHTML("afterbegin", `
    <button class="hamburger" id="menuBtn" aria-label="Menu">${LG_ICONS.menu}</button>
    <div class="sidebar-overlay" id="overlay"></div>
    <aside class="sidebar" id="sidebar">
      <div class="brand">
        <div class="logo">${LG_ICONS.logo}</div>
        <div class="bt"><b>LoanGuard</b><span>Panel</span></div>
      </div>
      ${menu}
    </aside>`);
  const sb = document.getElementById("sidebar");
  const ov = document.getElementById("overlay");
  document.getElementById("menuBtn").addEventListener("click", () => {
    sb.classList.toggle("open"); ov.classList.toggle("open");
  });
  ov.addEventListener("click", () => { sb.classList.remove("open"); ov.classList.remove("open"); });
  document.getElementById("logout").addEventListener("click", () => {
    sessionStorage.removeItem("lg_session"); sessionStorage.removeItem("lg_user");
    sessionStorage.removeItem("lg_role"); location.href = "login.html";
  });
  // badge build selalu terlihat di pojok — pembeda panel lama vs baru
  if (window.LG_VERSION) {
    const b = document.createElement("div");
    b.style.cssText = "position:fixed;bottom:10px;right:10px;z-index:9999;background:rgba(99,102,241,.15);color:#6366f1;font-size:10px;font-weight:700;padding:3px 8px;border-radius:8px;font-family:monospace;";
    b.title = "SHA build panel ini — harus sama dengan commit terbaru";
    b.textContent = "build " + window.LG_VERSION.sha;
    document.body.appendChild(b);
  }
}
window.LGShell = LGShell;
window.LG_ICONS = LG_ICONS;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
    .then(reg => {
      try { reg.update(); } catch (_) {}
      // tab yang terbuka lama tetap memeriksa SW baru setiap menit → panel self-update
      setInterval(() => { try { reg.update(); } catch (_) {} }, 60000);
    })
    .catch(() => {});
  // saat SW baru mengambil alih, muat ulang sekali supaya file versi baru terpakai
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!sessionStorage.getItem("lg_sw_reloaded")) {
      sessionStorage.setItem("lg_sw_reloaded", "1");
      location.reload();
    }
  });
}
