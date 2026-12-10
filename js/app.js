api.guard();
LGShell("perangkat");
const state = { devices: [], payments: [], filter: "all", q: "" };

function isOnline(d) {
  if (!d.last_seen) return false;
  return (Date.now() - new Date(d.last_seen).getTime()) < 120000;
}
function batteryColor(b) {
  if (b === null || b === undefined) return "var(--muted)";
  if (b <= 15) return "var(--danger)";
  if (b <= 30) return "var(--warn)";
  return "var(--ok)";
}
function statusChips(d) {
  const chips = [];
  if (d.revoked) chips.push('<span class="chip bad">Arsip</span>');
  else chips.push(isOnline(d) ? '<span class="chip ok">Online</span>' : '<span class="chip bad">Offline</span>');
  if (d.gps_on === false) chips.push('<span class="chip warn">GPS mati</span>');
  if (d.locked) chips.push('<span class="chip bad">Terkunci</span>');
  chips.push(d.platform === "ios" ? '<span class="chip info">iPhone</span>' : '<span class="chip info">Android</span>');
  return chips.join(" ");
}

function computeOverdue() {
  const today = new Date().toISOString().slice(0, 10);
  state.devices.forEach(d => {
    const devPays = state.payments.filter(p => p.device_id === d.id && !p.paid_at);
    d._overdue = 0; d._daysLeft = 0;
    if (devPays.length > 0 && devPays[0].due_at) {
      const diff = Math.ceil((new Date(devPays[0].due_at + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
      d._overdue = diff < 0 ? Math.abs(diff) : 0;
      d._daysLeft = diff > 0 ? diff : 0;
    }
  });
}

function renderStats() {
  const act = state.devices.filter(d => !d.revoked);
  const total = act.length;
  const online = act.filter(isOnline).length;
  const gpsOff = act.filter(d => d.gps_on === false).length;
  const crit = act.filter(d => (d.battery || 0) <= 15).length;
  const late = act.filter(d => (d.amount || 0) > 0 && d._overdue > 0).length;
  document.getElementById("stats").innerHTML = `
    <div class="stat"><div class="l">Total</div><div class="n">${total}</div></div>
    <div class="stat ok"><div class="l">Online</div><div class="n">${online}</div></div>
    <div class="stat warn"><div class="l">GPS Mati</div><div class="n">${gpsOff}</div></div>
    <div class="stat bad"><div class="l">Baterai Kritis</div><div class="n">${crit}</div></div>
    <div class="stat bad"><div class="l">Terlambat</div><div class="n">${late}</div></div>
  `;
}

const FILTERS = [
  { id: "all", label: "Semua" },
  { id: "online", label: "Online" },
  { id: "gpsoff", label: "GPS Mati" },
  { id: "crit", label: "Kritis" },
  { id: "locked", label: "Terkunci" },
  { id: "late", label: "Terlambat" },
  { id: "missing", label: "Hilang >24j" },
  { id: "lunas", label: "Lunas" },
  { id: "arsip", label: "Arsip" },
];

function renderFilters() {
  document.getElementById("filters").innerHTML = FILTERS.map(f =>
    `<button class="${state.filter === f.id ? 'active' : ''}" data-f="${f.id}">${esc(f.label)}</button>`
  ).join("");
  document.querySelectorAll("#filters button").forEach(b => {
    b.addEventListener("click", () => { state.filter = b.dataset.f; renderList(); renderFilters(); });
  });
}

function matches(d) {
  const q = state.q.toLowerCase();
  if (q && !((d.name || "") + " " + (d.contract || "") + " " + (d.phone || "")).toLowerCase().includes(q)) return false;
  const isPaid = (d.amount || 0) <= 0;
  if (state.filter === "arsip") return !!d.revoked;
  if (d.revoked) return false;
  switch (state.filter) {
    case "online": return isOnline(d) && !isPaid;
    case "gpsoff": return d.gps_on === false && !isPaid;
    case "crit": return (d.battery || 0) <= 15 && !isPaid;
    case "locked": return !!d.locked && !isPaid;
    case "late": return d._overdue > 0;
    case "missing": return !d.last_seen || (Date.now() - new Date(d.last_seen).getTime()) > 86400000;
    case "lunas": return isPaid;
    default: return true;
  }
}

function renderList() {
  const list = document.getElementById("list");
  const devs = state.devices.filter(matches);
  if (devs.length === 0) {
    list.innerHTML = `<div class="card empty">
      <div>${LG_ICONS.device.replace('<svg', '<svg class="ic"')}</div>
      <b>Tidak ada perangkat</b> Ubah filter atau kata pencarian.</div>`;
    return;
  }
  list.innerHTML = devs.map(d => {
    const bat = d.battery ?? 0;
    const lastSeen = d.last_seen ? new Date(d.last_seen).toLocaleString("id-ID") : "-";
    const due = (d.amount || 0) <= 0 ? '<span class="chip ok">Lunas</span>'
      : d._overdue > 0 ? `<span class="chip bad">Telat ${d._overdue}h</span>`
      : d._daysLeft > 0 ? `<span class="chip warn">Sisa ${d._daysLeft}h</span>` : "";
    return `
    <div class="device-card">
      <div class="header">
        <div>
          <div class="name">${esc(d.name)}${d.perm_ok === false ? ' <span class="chip bad" title="Izin dicabut — device tidak terlacak penuh">⚠ IZIN</span>' : ''}</div>
          <div class="contract">${esc(d.contract || "-")} &middot; ${esc(d.phone || "-")}</div>
        </div>
        <div class="text-center">${statusChips(d)} ${due}</div>
      </div>
      <div class="meta">
        <span>💰 ${Number(d.amount || 0).toLocaleString("id-ID")}</span>
        <span>📅 ${d.tenor_days > 0 ? d.tenor_days + " hari" : (d.tenor_months || 0) + " bulan"}</span>
        <span>🔋 ${bat}%</span>
        <span>🕐 ${lastSeen}</span>
      </div>
      <div class="bar"><div style="width:${bat}%;background:${batteryColor(bat)}"></div></div>
      <div class="coords">${d.lat ?? "-"}, ${d.lng ?? "-"} (acc ${d.accuracy ?? "-"}m)</div>
      <div class="actions">
        <button class="btn sm" onclick="location.href='device.html?id=${d.id}'">Buka</button>
        <button class="btn sm secondary" onclick="openMaps(${d.lat},${d.lng})">Maps</button>
      </div>
    </div>`;
  }).join("");
}

function openMaps(lat, lng) {
  if (lat == null || lng == null) return;
  window.open(`https://www.google.com/maps?q=${lat},${lng}`, "_blank");
}
window.openMaps = openMaps;

async function load() {
  try {
    const me = encodeURIComponent(sessionStorage.getItem("lg_user") || "");
    state.devices = await LG.api(`/rest/v1/devices?owner_user=eq.${me}&order=last_seen.desc`);
    const pays = await LG.api("/rest/v1/payments?select=device_id,due_at,paid_at&order=due_at.asc");
    state.payments = pays || [];
    computeOverdue();
  } catch (e) {
    console.error(e);
    state.devices = [];
    showToast("Gagal memuat data", "err");
  }
  render();
  const dbg = document.getElementById("dbg");
  if (dbg) {
    const me = sessionStorage.getItem("lg_user") || "-";
    const ver = (window.LG_VERSION && window.LG_VERSION.sha) ? ` · build ${String(window.LG_VERSION.sha).slice(0, 7)}` : "";
    dbg.textContent = `Login: ${me} · ${state.devices.filter(d => !d.revoked).length} aktif + ${state.devices.filter(d => d.revoked).length} arsip · diperbarui ${new Date().toLocaleTimeString("id-ID")}${ver}`;
  }
}

function render() { renderStats(); renderFilters(); renderList(); }

document.getElementById("q").addEventListener("input", e => { state.q = e.target.value; renderList(); });
const sIco = document.querySelector(".search span");
if (sIco) sIco.outerHTML = LG_ICONS.search;

function showToast(msg, type = "ok") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 3000);
}

load();
setInterval(load, 5000);
// tab dibuka kembali (dari background Android) → muat segar seketika, tanpa menunggu timer
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
window.addEventListener("focus", () => { try { load(); } catch (_) {} });
