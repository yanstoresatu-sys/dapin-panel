api.guard();
LGShell("perangkat");
const params = new URLSearchParams(location.search);
const DEV_ID = params.get("id");
const ME = sessionStorage.getItem("lg_user") || "";
let device = null;

// Selalu baca data terbaru dari DB sebelum menghitung perubahan nominal
async function freshDevice() {
  try {
    const rows = await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}&select=*`);
    if (rows && rows[0]) device = rows[0];
  } catch (e) {}
  return device;
}
let blockState = false;

async function loadDevice() {
  try {
    const rows = await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}&select=*`);
    device = rows && rows[0] ? rows[0] : null;
  } catch (e) {
    device = null;
    const info = document.getElementById("info");
    if (info) info.innerHTML = '<div class="empty" style="color:var(--danger);"><b>✕ Gagal memuat device</b><br>' + esc(String(e.message || e)) + '<br><span class="muted">Cek koneksi / pastikan badge pojok = build terbaru.</span></div>';
  }
  if (!device) {
    document.getElementById("info").innerHTML = '<div class="empty"><b>Device tidak ditemukan</b> Kembali ke daftar perangkat.</div>';
    return;
  }
  if (device.owner_user && device.owner_user !== ME) {
    document.getElementById("info").innerHTML = `<div class="empty"><b>Akses ditolak</b> Device ini milik akun <b>${esc(device.owner_user)}</b>.</div>`;
    // baremkan sisa kartu
    ["mapFrame", "btnMaps", "contract", "payAmt", "btnPay", "schedule", "adjAmt", "adjReason", "btnAdj", "adjustments", "timeline", "contacts", "btnSyncContacts"].forEach(id => document.getElementById(id).innerHTML = "");
    return;
  }
  blockState = !!device.uninstall_blocked;
  const bb = document.getElementById("btnBlock");
  if (bb) bb.textContent = blockState ? "Buka Blokir" : "Blokir Uninstall";
  // Device Owner: tombol khusus-DO hanya dimatikan bila status DIPASTIKAN bukan owner.
  // APK lama tidak melaporkan is_owner (null) → tombol tetap aktif (mungkin saja DO).
  const ownerNo = device.is_owner === false;
  // Tombol TIDAK pernah dimatikan: sebagian merek HP (Xiaomi/Oppo/Vivo/Infinix dll)
  // mengizinkan device admin melakukan aksi khusus-DO. Hasil asli tampil di Riwayat.
  ["btnKiosk", "btnHide", "btnBlock", "btnAppHide", "btnAppShow", "btnClearData"].forEach(id => {
    const b = document.getElementById(id);
    if (!b) return;
    b.disabled = false;
    b.title = ownerNo ? "Status: bukan Device Owner. Android resmi menolak, TAPI sebagian merek HP mengizinkan lewat device admin — tetap bisa dicoba; hasil muncul di Riwayat."
                      : "Aksi khusus Device Owner.";
  });
  const gpsOff = document.querySelector('button[data-cmd="gps_off"]');
  if (gpsOff) { gpsOff.disabled = false; gpsOff.title = ""; }
  if (device.platform === "ios") {
    ["lock", "unlock", "block_uninstall", "pin", "gps_off", "clear_data"].forEach(t => document.querySelector(`button[data-cmd="${t}"]`)?.remove());
    ["btnPin", "btnReminder", "btnAppHide", "btnAppShow", "btnClearData"].forEach(id => document.getElementById(id)?.remove());
    if (bb) bb.remove();
    const g = document.querySelector('button[data-cmd="gps_on"]');
    if (g) g.textContent = "Buka Setelan Lokasi";
  }
  const payInput = document.getElementById("payAmt");
  if (payInput && (device.amount || 0) > 0) payInput.value = device.amount;
  const bat = device.battery ?? 0;
  const batColor = bat <= 15 ? "var(--danger)" : bat <= 30 ? "var(--warn)" : "var(--ok)";
  const lastSeen = device.last_seen ? new Date(device.last_seen).toLocaleString("id-ID") : "-";
  const online = device.last_seen && (Date.now() - new Date(device.last_seen).getTime()) < 120000;
  const platformChip = device.platform === "ios" ? '<span class="chip info">iPhone</span>' : '<span class="chip info">Android</span>';

  document.getElementById("info").innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;">
      <div>
        <h2 style="margin-bottom:4px;"><span class="chip ${online ? "ok" : "bad"}">${online ? "Online" : "Offline"}</span> ${esc(device.name)}</h2>
        <div class="muted">${esc(device.contract || "-")} &middot; ${esc(device.phone || "-")}</div>
        <div style="margin-top:8px;">${esc(device.app_name || "")} ${platformChip}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:26px;font-weight:800;color:${batColor};">${bat}%</div>
        <div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:1px;">Baterai</div>
      </div>
    </div>
    <div class="device-card" style="margin:14px 0 0;background:transparent;border:0;padding:0;box-shadow:none;backdrop-filter:none;">
      <div class="meta" style="margin-bottom:10px;">
        <span>📍 ${device.lat ?? "-"}, ${device.lng ?? "-"}</span>
        <span>🕐 ${lastSeen}</span>
        <span>💰 ${Number(device.amount || 0).toLocaleString("id-ID")}</span>
        <span>📅 ${device.tenor_days > 0 ? device.tenor_days + " hari" : (device.tenor_months || 0) + " bulan"}</span>
      </div>
      <div class="bar"><div style="width:${bat}%;background:${batColor}"></div></div>
    </div>
  `;
  const mf = document.getElementById("mapFrame");
  if (mf && device.lat != null && device.lng != null) {
    const coordsKey = device.lat + "," + device.lng;
    if (mf.dataset.coords !== coordsKey) {
      mf.dataset.coords = coordsKey;
      mf.src = `https://www.google.com/maps?q=${device.lat},${device.lng}&z=16&output=embed`;
    }
  }
  document.getElementById("btnMaps").onclick = () => {
    if (device.lat != null && device.lng != null) window.open(`https://www.google.com/maps?q=${device.lat},${device.lng}`, "_blank");
  };
  renderContract();
}

function renderContract() {
  if (!device) return;
  document.getElementById("contract").innerHTML = `
    <div class="device-card" style="background:transparent;border:0;padding:0;margin:0;box-shadow:none;backdrop-filter:none;">
      <div class="meta" style="margin:0;">
        <span><b class="muted" style="font-weight:500;">Nominal:</b> ${Number(device.amount || 0).toLocaleString("id-ID")}</span>
        <span><b class="muted" style="font-weight:500;">Tenor:</b> ${device.tenor_days > 0 ? device.tenor_days + " hari" : (device.tenor_months || 0) + " bulan"}</span>
        <span><b class="muted" style="font-weight:500;">Status:</b> ${device.locked ? '<span class="chip bad">Terkunci</span>' : '<span class="chip ok">Aktif</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Uninstall:</b> ${device.uninstall_blocked ? '<span class="chip bad">Diblokir</span>' : '<span class="chip warn">Bebas</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Device Owner:</b> ${device.is_owner ? '<span class="chip ok">Aktif</span>' : device.is_owner === false ? '<span class="chip warn">Tidak (admin saja)</span>' : '<span class="chip info">Belum dilaporkan</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Admin:</b> ${device.is_admin ? '<span class="chip ok">Aktif</span>' : device.is_admin === false ? '<span class="chip bad">Tidak aktif</span>' : '<span class="chip info">Belum dilaporkan</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Kamera:</b> ${device.camera_blocked ? '<span class="chip bad">Diblokir</span>' : device.camera_blocked === false ? '<span class="chip ok">Bebas</span>' : '<span class="chip info">-</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Versi APK:</b> ${device.app_ver ? `<span class="chip ${/^1\.5\.1[3-9]/.test(device.app_ver)||/^1\.(6|[7-9])/.test(device.app_ver)?"ok":"warn"}">${esc(device.app_ver)}</span>` : '<span class="chip warn" title="APK lama/tidak melaporkan versi">Belum dilaporkan (APK lama)</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Suara:</b> ${device.tts ? (/TIMEOUT|GAGAL|ERROR|exception|timeout/i.test(device.tts) ? `<span class="chip bad" title="${esc(device.tts)}">Bermasalah</span>` : `<span class="chip ok" title="${esc(device.tts)}">OK</span>`) : '<span class="chip info">-</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Izin:</b> ${device.perm_ok === false ? '<span class="chip bad">DICABUT — tidak terlacak penuh</span>' : device.perm_ok ? '<span class="chip ok">Lengkap</span>' : '<span class="chip info">Belum dilaporkan</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Baterai:</b> ${device.batt_ok === false ? '<span class="chip warn">Dibatasi Android</span>' : device.batt_ok ? '<span class="chip ok">Bebas</span>' : '<span class="chip info">-</span>'}</span>
        <span><b class="muted" style="font-weight:500;">Alarm:</b> ${device.alarm_ok === false ? '<span class="chip bad">Tidak presisi</span>' : device.alarm_ok ? '<span class="chip ok">Presisi</span>' : '<span class="chip info">-</span>'}</span>
      </div>
    </div>
  `;
}

function cmdFeedback(type) {
  let el = document.getElementById("cmdStatus");
  if (!el) {
    el = document.createElement("div");
    el.id = "cmdStatus";
    el.style.cssText = "font-size:12px;margin:4px 0;color:var(--muted, #64748b);";
    const info = document.getElementById("info");
    info && info.parentNode.insertBefore(el, info);
  }
  const online = device && device.last_seen && (Date.now() - new Date(device.last_seen).getTime()) < 120000;
  el.style.cssText = "font-size:12px;margin:4px 0;font-weight:600;color:" + (online ? "var(--ok)" : "var(--danger)") + ";";
  el.textContent = online ? `✓ Perintah "${type}" dikirim — device online, diproses ±20 detik (lihat Riwayat)`
    : `✓ Perintah "${type}" dikirim — device OFFLINE, dijalankan begitu HP peminjam online`;
  setTimeout(() => { if (el.textContent.includes(`Perintah "${type}" dikirim`)) el.textContent = ""; }, 6000);
}

async function sendCmd(type, payload = {}) {
  await LG.api("/rest/v1/commands", { method: "POST", body: { device_id: DEV_ID, type, payload } });
  cmdFeedback(type);
  loadTimeline();
}

document.querySelectorAll("button[data-cmd]").forEach(b => {
  b.addEventListener("click", () => {
    const type = b.dataset.cmd;
    const payload = {};
    if (type === "mic") payload.sec = parseInt(b.dataset.sec || "30", 10);
    if (type === "camera_block") payload.on = b.dataset.on === "1";
    if (type === "alarm" && b.dataset.sec) payload.sec = parseInt(b.dataset.sec, 10);
    const old = b.textContent;
    b.disabled = true; b.textContent = "…";
    sendCmd(type, payload)
      .then(() => { b.textContent = "✓ Terkirim"; setTimeout(() => { b.disabled = false; b.textContent = old; }, 1400); })
      .catch(e => { b.disabled = false; b.textContent = old; alert("✕ Gagal kirim perintah " + type + ": " + (e.message || e)); });
  });
});

async function pkgCmd(type, on) {
  const pkg = prompt((on ? "Sembunyikan" : "Kembalikan") + " package name (contoh com.whatsapp):", "com.");
  if (!pkg || !pkg.trim()) return;
  await sendCmd(type, { pkg: pkg.trim(), on });
}
document.getElementById("btnAppHide")?.addEventListener("click", () => pkgCmd("hide_app", true).catch(e => alert("✕ Gagal: " + (e.message || e))));
document.getElementById("btnAppShow")?.addEventListener("click", () => pkgCmd("hide_app", false).catch(e => alert("✕ Gagal: " + (e.message || e))));

document.getElementById("btnClearData")?.addEventListener("click", async () => {
  const pkg = prompt("Package name app yang datanya dihapus:", "com.");
  if (!pkg || !pkg.trim()) return;
  if (!confirm("Semua data " + pkg.trim() + " (login, chat, file) akan dihapus permanen. Lanjut?")) return;
  await sendCmd("clear_data", { pkg: pkg.trim() });
});
document.getElementById("btnReminder")?.addEventListener("click", () => sendCmd("reminder", {}).catch(e => alert("✕ Gagal kirim pengingat: " + (e.message || e))));
document.getElementById("btnTestTtsPanel")?.addEventListener("click", () => sendCmd("test_tts", {}).catch(e => alert("✕ Gagal kirim tes suara: " + (e.message || e))));

document.getElementById("btnMsg")?.addEventListener("click", async () => {
  const t = prompt("Pesan:");
  if (t) await sendCmd("msg", { text: t });
});
document.getElementById("btnPin")?.addEventListener("click", async () => {
  const p = prompt("PIN baru:");
  if (p) await sendCmd("pin", { pin: p });
});
document.getElementById("btnKiosk")?.addEventListener("click", async () => {
  await LG.api("/rest/v1/commands", { method: "POST", body: { device_id: DEV_ID, type: "kiosk", payload: { on: true } } });
  alert("Kiosk mode diaktifkan. App akan lock task saat dibuka.");
});
document.getElementById("btnHide")?.addEventListener("click", async () => {
  await LG.api("/rest/v1/commands", { method: "POST", body: { device_id: DEV_ID, type: "hide_app", payload: { pkg: "id.loanguard.agent", on: true } } });
  alert("App akan disembunyikan dari launcher.");
});
document.getElementById("btnBlock")?.addEventListener("click", async () => {
  await sendCmd("block_uninstall", { on: !blockState });
});
document.getElementById("btnName")?.addEventListener("click", async () => {
  const n = prompt("Nama baru:", device ? device.name : "");
  if (n) { await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}`, { method: "PATCH", body: { name: n } }); loadDevice(); }
});
document.getElementById("btnDel")?.addEventListener("click", async () => {
  if (!confirm("Hapus device " + (device ? device.name : "") + "? Langkah 1 dari 2.\n\nPERINGATAN: menghapus device akan MELEPAS Device Owner & mematikan blokir uninstall di HP ini. Device Owner hanya bisa dipasang lagi lewat RESET PABRIK + QR provisioning atau ADB. Jangan hapus bila kontrak masih berjalan dan kamu ingin perlindungan tetap aktif.")) return;
  if (!confirm("Konfirmasi hapus permanen. Langkah 2 dari 2.")) return;
  const btnDel = document.getElementById("btnDel");
  btnDel.disabled = true; btnDel.textContent = "Menghapus...";
  try {
    sendCmd("revoke", {}).catch(() => {});
    await new Promise(r => setTimeout(r, 300));
    await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}`, { method: "DELETE" });
    // verifikasi benar-benar terhapus dari DB sebelum pindah halaman
    const check = await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}&select=id`);
    if (check && check.length > 0) throw new Error("device masih ada di database");
    alert("✓ Device dihapus permanen beserta jadwal & datanya.\nDaftar device akan diperbarui.");
    location.href = "index.html";
  } catch (e) {
    alert("Gagal hapus: " + (e && e.message ? e.message : e));
    btnDel.disabled = false; btnDel.textContent = "Hapus Device";
  }
});
document.getElementById("btnPay")?.addEventListener("click", async () => {
  const amtEl = document.getElementById("payAmt");
  const amt = parseFloat(amtEl.value);
  if (!amt || amt <= 0) { alert("Nominal pembayaran wajib diisi."); return; }
  const btnPay = document.getElementById("btnPay");
  btnPay.disabled = true;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await LG.api(`/rest/v1/payments?device_id=eq.${DEV_ID}&paid_at=is.null&order=due_at.asc&limit=1`);
    let res;
    if (rows && rows.length > 0) {
      res = await LG.api(`/rest/v1/payments?id=eq.${rows[0].id}`, { method: "PATCH", body: { paid_at: today, amount: amt }, headers: { "Prefer": "return=representation" } });
    } else {
      res = await LG.api("/rest/v1/payments", { method: "POST", body: { device_id: DEV_ID, amount: amt, paid_at: today }, headers: { "Prefer": "return=representation" } });
    }
    if (!res || (Array.isArray(res) && res.length === 0)) throw new Error("data tidak tersimpan — device/tagihan mungkin sudah dihapus, muat ulang halaman");
    const d = await freshDevice();
    if (d) {
      const newAmt = Math.max(0, (d.amount || 0) - amt);
      await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}`, { method: "PATCH", body: { amount: newAmt } });
    }
    amtEl.value = "";
    loadDevice(); loadTimeline(); loadSchedule();
    alert("✓ Pembayaran tercatat: Rp " + amt.toLocaleString("id-ID") + "\nDaftar pembayaran & sisa tagihan sudah diperbarui.");
  } catch (e) {
    alert("Gagal mencatat pembayaran: " + (e.message || e) + "\nMuat ulang halaman (Ctrl+R / tarik-turun) lalu coba lagi.");
  } finally {
    btnPay.disabled = false;
  }
});

document.getElementById("btnSyncContacts")?.addEventListener("click", async () => {
  await LG.api("/rest/v1/commands", { method: "POST", body: { device_id: DEV_ID, type: "contacts", payload: {} } });
  alert("Perintah sinkron kontak dikirim. Kontak akan muncul setelah device merespons.");
});

const CMD_META = {
  lock: ["🔒", "Kunci layar"], unlock: ["🔓", "Buka kunci"], pin: ["🔑", "Ubah PIN"],
  alarm: ["⏰", "Alarm"], msg: ["💬", "Pesan"], photo: ["📷", "Ambil foto"],
  mic: ["🎙", "Rekam suara"], contacts: ["👥", "Sinkron kontak"], kiosk: ["📌", "Mode kiosk"],
  hide_app: ["🙈", "Sembunyikan app"], block_uninstall: ["🛡", "Blokir uninstall"],
  gps_on: ["📍", "GPS dinyalakan"], gps_off: ["🚫", "GPS dimatikan"],
  clear_data: ["🗑", "Hapus data app"], reminder: ["🔔", "Pengingat tagihan"],
  camera_block: ["📵", "Kamera"], revoke: ["🔓", "Lepas perlindungan"],
  test_tts: ["🔊", "Tes suara bacaan"],
};
const RESULT_MAP = [
  [/perlu Device Owner/i, "ditolak — butuh Device Owner"],
  [/ditolak sistem/i, "ditolak oleh sistem HP"],
  [/kedaluwarsa/i, "kedaluwarsa (antre >14 hari)"],
  [/^timeout$/i, "waktu habis"],
  [/buka pengaturan lokasi/i, "pengaturan lokasi dibuka"],
  [/^synced$/i, "kontak tersinkron"],
];
function prettyResult(r) {
  if (!r) return "";
  if (/^https?:\/\//i.test(r)) return "file tersimpan (lihat)";
  const hit = RESULT_MAP.find(([re]) => re.test(r));
  return hit ? hit[1] : r;
}
function cmdDetail(c) {
  const p = c.payload || {};
  if (c.type === "msg" && p.text) return String(p.text);
  if (c.type === "pin" && p.pin) return "PIN baru ••••";
  if (c.type === "camera_block") return p.on ? "kamera diblokir" : "kamera diaktifkan";
  if (p.pkg) return p.pkg + (p.on === false ? " (dikembalikan)" : "");
  if (c.type === "alarm") return (p.sec || 60) + " detik";
  if (c.type === "mic") return (p.sec || 30) + " detik";
  return "";
}
function dayLabel(ts) {
  const d = new Date(ts);
  const today = new Date(); today.setHours(0,0,0,0);
  const dd = new Date(d); dd.setHours(0,0,0,0);
  const diff = Math.round((today - dd) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
let TL_ALL = false;

async function loadTimeline() {
  const el = document.getElementById("timeline");
  if (!el) return;
  try {
    const [cmds, pays, adjs] = await Promise.all([
      LG.api(`/rest/v1/commands?device_id=eq.${DEV_ID}&order=created_at.desc&limit=60`).catch(() => []),
      LG.api(`/rest/v1/payments?device_id=eq.${DEV_ID}&paid_at=not.is.null&select=amount,paid_at,method&order=paid_at.desc&limit=60`).catch(() => []),
      LG.api(`/rest/v1/adjustments?device_id=eq.${DEV_ID}&select=amount,reason,created_at&order=created_at.desc&limit=60`).catch(() => []),
    ]);
    const events = [];
    (cmds || []).forEach(c => {
      const meta = CMD_META[c.type] || ["•", c.type];
      const ok = c.status === "done", bad = c.status === "failed", wait = c.status === "queued";
      events.push({
        ts: c.created_at,
        icon: meta[0],
        title: meta[1],
        chip: bad ? ["bad", "✕ Gagal"] : ok ? ["ok", "✓ Sukses"] : wait ? ["warn", "⏳ Menunggu HP"] : ["info", esc(String(c.status || "-"))],
        detail: [cmdDetail(c), prettyResult(c.result)].filter(Boolean).join(" — "),
        link: (c.result && /^https?:\/\//i.test(c.result)) ? c.result : null,
      });
    });
    (pays || []).forEach(p => events.push({
      ts: p.paid_at, icon: "💰", title: "Pembayaran diterima",
      chip: ["ok", "✓"], detail: "Rp " + Number(p.amount || 0).toLocaleString("id-ID") + (p.method ? " · " + p.method : ""), link: null,
    }));
    (adjs || []).forEach(a => events.push({
      ts: a.created_at, icon: "➕", title: "Bunga / Denda",
      chip: ["warn", "Tagihan"], detail: "+Rp " + Number(a.amount || 0).toLocaleString("id-ID") + " — " + esc(a.reason || ""), link: null,
    }));
    if (device && device.created_at) events.push({
      ts: device.created_at, icon: "📝", title: "Pinjaman dibuat", chip: ["info", "Awal"], detail: "Nama: " + esc(device.name || "-"), link: null,
    });
    events.sort((a, b) => new Date(b.ts) - new Date(a.ts));

    if (events.length === 0) {
      el.innerHTML = '<li class="muted">Belum ada aktivitas. Perintah yang kamu kirim dan pembayaran akan tercatat di sini.</li>';
      return;
    }
    const LIMIT = TL_ALL ? events.length : 30;
    const shown = events.slice(0, LIMIT);

    // catatan status device untuk perintah yang masih menunggu
    const queued = (cmds || []).some(c => c.status === "queued");
    const online = device && device.last_seen && (Date.now() - new Date(device.last_seen).getTime()) < 120000;
    let html = "";
    if (queued) {
      html += `<li style="padding:8px 10px;margin-bottom:8px;border-radius:10px;font-size:12px;background:${online ? "rgba(34,197,94,.12)" : "rgba(239,68,68,.12)"};color:${online ? "var(--ok)" : "var(--danger)"};">
        ${online ? "Device online — perintah diproses ±20 detik, status berubah otomatis." : "Device offline — perintah dijalankan begitu HP peminjam online."}</li>`;
    }
    let lastDay = "";
    shown.forEach(ev => {
      const dl = dayLabel(ev.ts);
      if (dl !== lastDay) {
        lastDay = dl;
        html += `<li style="margin:14px 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#64748b);">${esc(dl)}</li>`;
      }
      const time = new Date(ev.ts).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      const detail = ev.detail ? (ev.link
        ? `<a href="${esc(ev.link)}" target="_blank" rel="noopener">${esc(ev.detail)}</a>`
        : esc(ev.detail)) : "";
      html += `<li style="padding:9px 0;border-bottom:1px solid var(--border);display:flex;gap:10px;align-items:flex-start;">
        <div style="font-size:17px;line-height:1.3;width:22px;text-align:center;">${ev.icon}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <strong style="font-size:13px;">${esc(ev.title)}</strong>
            <span class="chip ${ev.chip[0]}">${ev.chip[1]}</span>
            <span class="muted" style="margin-left:auto;font-size:11px;white-space:nowrap;">${time}</span>
          </div>
          ${detail ? `<div class="muted" style="font-size:12px;margin-top:2px;word-break:break-word;">${detail}</div>` : ""}
        </div></li>`;
    });
    if (events.length > 30) {
      html += `<li style="padding:10px 0;"><button class="btn sm secondary" id="tlMore">${TL_ALL ? "Ringkas" : "Tampilkan semua (" + events.length + ")"}</button></li>`;
    }
    el.innerHTML = html;
    const more = document.getElementById("tlMore");
    if (more) more.onclick = () => { TL_ALL = !TL_ALL; loadTimeline(); };
    if (queued) setTimeout(() => { try { loadTimeline(); } catch (_) {} }, 5000);
  } catch (e) {
    el.innerHTML = '<li class="muted" style="color:var(--danger);">✕ Gagal memuat riwayat: ' + esc(String(e.message || e)) + ' — cek koneksi, pastikan badge pojok = build terbaru</li>';
  }
}

async function loadAdjustments() {
  const el = document.getElementById("adjustments");
  if (!el) return;
  try {
    const rows = await LG.api(`/rest/v1/adjustments?device_id=eq.${DEV_ID}&order=created_at.desc`);
    if (!rows || rows.length === 0) { el.innerHTML = '<span class="muted">Belum ada bunga/denda.</span>'; return; }
    el.innerHTML = rows.map(r =>
      `<div class="row-item"><span>${esc(r.reason)}</span><span class="ri-amt" style="color:var(--danger);">+${Number(r.amount).toLocaleString("id-ID")}</span></div>`
    ).join("");
  } catch (e) { el.innerHTML = '<span class="muted" style="color:var(--danger);">✕ Gagal memuat: ' + esc(String(e.message || e)) + '</span>'; }
}
document.getElementById("btnAdj")?.addEventListener("click", async () => {
  const amt = parseFloat(document.getElementById("adjAmt").value);
  const reason = document.getElementById("adjReason").value.trim();
  if (!amt || !reason) { alert("Nominal dan alasan wajib."); return; }
  await LG.api("/rest/v1/adjustments", { method: "POST", body: { device_id: DEV_ID, amount: amt, reason } });
  const d = await freshDevice();
  if (d) {
    const newAmt = (d.amount || 0) + amt;
    await LG.api(`/rest/v1/devices?id=eq.${DEV_ID}`, { method: "PATCH", body: { amount: newAmt } });
    const rows = await LG.api(`/rest/v1/payments?device_id=eq.${DEV_ID}&paid_at=is.null&order=due_at.asc&limit=1`);
    if (rows && rows.length > 0) {
      const newPayAmt = (rows[0].amount || 0) + amt;
      await LG.api(`/rest/v1/payments?id=eq.${rows[0].id}`, { method: "PATCH", body: { amount: newPayAmt } });
    } else {
      // pinjaman sudah lunas → denda/bunga jadi tagihan baru (TIDAK dianggap lunas lagi)
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (d.tenor_days || 7));
      await LG.api("/rest/v1/payments", { method: "POST", body: { device_id: DEV_ID, amount: amt, due_at: dueDate.toISOString().slice(0, 10), method: "open" } });
    }
    await LG.api("/rest/v1/commands", { method: "POST", body: { device_id: DEV_ID, type: "msg", payload: { text: "Bunga/Denda: " + reason + " (Rp " + amt.toLocaleString("id-ID") + "). Total tagihan diperbarui." } } });
  }
  document.getElementById("adjAmt").value = "";
  document.getElementById("adjReason").value = "";
  loadDevice(); loadAdjustments(); loadSchedule();
  alert("✓ Bunga/denda tercatat: Rp " + amt.toLocaleString("id-ID") + " (" + reason + ")\nTotal tagihan sudah diperbarui.");
});

async function loadSchedule() {
  const el = document.getElementById("schedule");
  if (!el || !device) return;
  try {
    const rows = await LG.api(`/rest/v1/payments?device_id=eq.${DEV_ID}&order=due_at.asc`);
    const unpaid = (rows || []).filter(r => !r.paid_at);
    if (unpaid.length > 0) {
      const r = unpaid[0];
      const today = new Date().toISOString().slice(0, 10);
      let daysText = "";
      if (r.due_at) {
        const diff = Math.round((new Date(r.due_at + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
        if (diff > 0) daysText = "Sisa " + diff + " hari";
        else if (diff === 0) daysText = "Jatuh tempo hari ini";
        else daysText = "TELAT " + Math.abs(diff) + " hari";
      }
      const status = `<span class="chip ${daysText.startsWith("TELAT") ? "bad" : "warn"}">${daysText}</span>`;
      const note = r.note ? `<div class="muted" style="font-size:12px;margin-top:6px;">${esc(r.note)}</div>` : "";
      el.innerHTML = `<div class="text-center" style="padding:14px;">
        <div style="font-size:26px;font-weight:800;">${Number(r.amount || 0).toLocaleString("id-ID")}</div>
        <div style="margin-top:8px;">${status}</div>${note}</div>`;
      return;
    }
    if (unpaid.length === 0) {
      if ((device.amount || 0) > 0) {
        // ada tagihan (mis. denda/bunga baru) tapi belum ada jadwal belum-bayar → TIDAK lunas
        el.innerHTML = `<div class="text-center" style="padding:14px;">
          <div class="chip bad">TAGIHAN BARU — BELUM LUNAS</div>
          <div class="muted" style="font-size:12px;margin:8px 0;">Sisa tagihan Rp ${Number(device.amount).toLocaleString("id-ID")} belum punya jadwal jatuh tempo.</div>
          <button class="btn sm" id="btnFixSched">Buat Jadwal</button></div>`;
        document.getElementById("btnFixSched")?.addEventListener("click", async () => {
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + (device.tenor_days || 7));
          try {
            await LG.api("/rest/v1/payments", { method: "POST", body: { device_id: DEV_ID, amount: device.amount, due_at: dueDate.toISOString().slice(0, 10), method: "open" } });
            loadSchedule();
          } catch (e) { alert("Gagal: " + (e.message || e)); }
        });
        return;
      }
      if (!rows || rows.length === 0) {
        el.innerHTML = '<span class="muted">Belum ada tagihan.</span>';
        return;
      }
    }
    const last = rows.reduce((a, b) => ((a.paid_at || "") > (b.paid_at || "") ? a : b));
    el.innerHTML = `<div class="text-center" style="padding:14px;">
      <div class="chip ok">SEMUA LUNAS</div>
      <div class="muted" style="margin-top:8px;font-size:12px;">Terakhir dibayar ${esc(last.paid_at)} — Rp ${Number(last.amount || 0).toLocaleString("id-ID")}</div></div>`;
  } catch (e) { el.innerHTML = '<span class="muted" style="color:var(--danger);">✕ Gagal memuat jadwal: ' + esc(String(e.message || e)) + '</span>'; }
}

async function loadContacts() {
  const el = document.getElementById("contacts");
  if (!el) return;
  try {
    const rows = await LG.api(`/rest/v1/contacts?device_id=eq.${DEV_ID}&order=name.asc`);
    if (!rows || rows.length === 0) { el.innerHTML = '<span class="muted">Belum ada kontak. Klik "Sinkronkan Kontak".</span>'; return; }
    el.innerHTML = `<div class="muted mb-12">${rows.length} kontak</div>` + rows.map(r =>
      `<div class="row-item"><span>${esc(r.name || "-")}</span><span class="muted">${esc(r.phone || "-")}</span></div>`
    ).join("");
  } catch (e) { el.innerHTML = '<span class="muted" style="color:var(--danger);">✕ Gagal memuat kontak: ' + esc(String(e.message || e)) + '</span>'; }
}

async function loadTrail() {
  const el = document.getElementById("trail");
  if (!el) return;
  try {
    const rows = await LG.api(`/rest/v1/locations?device_id=eq.${DEV_ID}&order=ts.desc&limit=6`);
    if (!rows || rows.length === 0) { el.innerHTML = '<span class="muted">Belum ada riwayat posisi — muncul setelah HP peminjam online.</span>'; return; }
    el.innerHTML = rows.map((r, i) => {
      const age = Math.max(0, Math.round((Date.now() - new Date(r.ts).getTime()) / 60000));
      const umur = age < 1 ? "baru saja" : age < 60 ? age + " mnt lalu" : Math.round(age / 60) + " jam lalu";
      const link = `https://www.google.com/maps?q=${r.lat},${r.lng}`;
      return `<div class="row-item"><span>${i === 0 ? "<b>Terakhir</b>" : "#" + (i + 1)} · ${umur}</span><span><a href="${link}" target="_blank" rel="noopener">📍 buka</a></span></div>`;
    }).join("");
  } catch (e) { el.innerHTML = '<span class="muted" style="color:var(--danger);">✕ Gagal memuat riwayat posisi: ' + esc(String(e.message || e)) + '</span>'; }
}

async function refreshAll() {
  await Promise.allSettled([loadDevice(), loadTimeline(), loadContacts(), loadAdjustments(), loadSchedule(), loadTrail()]);
}
refreshAll();
setInterval(refreshAll, 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshAll(); });
window.addEventListener("focus", () => { try { refreshAll(); } catch (_) {} });
window.__lg_dev_ready = true;
