const $ = id => document.getElementById(id);
const API_BASE = "https://license.amgeekz.my.id/";

function getAdminToken() {
  return localStorage.getItem("geekz_admin_token") || "";
}

function setAdminToken(token) {
  if (token) localStorage.setItem("geekz_admin_token", token);
}

function clearAdminToken() {
  localStorage.removeItem("geekz_admin_token");
}

async function apiFetch(path, options = {}) {
  const headers = options.headers || {};
  headers["Content-Type"] = "application/json";

  const token = getAdminToken();
  if (token) headers["X-Admin-Token"] = token;

  const res = await fetch(API_BASE + path, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (res.status === 401) {
    clearAdminToken();
    showLoginPanel();
    throw new Error("Session expired");
  }

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function showAdminPanel() {
  $("login-header").style.display = "none";
  $("admin-header").style.display = "flex";
  $("login-card").style.display = "none";
  $("admin-card").style.display = "block";
  $("bulk-card").style.display = "block";
  $("list-card").style.display = "block";
}

function showLoginPanel() {
  $("login-header").style.display = "block";
  $("admin-header").style.display = "none";
  $("login-card").style.display = "block";
  $("admin-card").style.display = "none";
  $("bulk-card").style.display = "none";
  $("list-card").style.display = "none";
}

function logout() {
  clearAdminToken();
  showLoginPanel();
  $("admin-pass").value = "";
  $("login-msg").textContent = "Anda telah logout.";
}

async function tryLogin() {
  const pass = $("admin-pass").value.trim();
  if (!pass) {
    $("login-msg").textContent = "Isi password terlebih dahulu.";
    return;
  }

  try {
    const response = await fetch(API_BASE + "/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": pass
      }
    });

    const data = await response.json();

    if (!data.ok) {
      $("login-msg").textContent = data.message || "Login gagal";
      return;
    }

    setAdminToken(data.token);
    $("login-msg").textContent = "";
    showAdminPanel();
    loadLicenses();

  } catch (error) {
    $("login-msg").textContent = "Error: " + error.message;
  }
}

function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function renderLicenses(items) {
  const tbody = $("tbl-body");
  tbody.innerHTML = "";

  items.forEach(it => {
    const tr = document.createElement("tr");
    tr.style.cursor = "pointer";

    const deviceInfo = [];

    if (it.products) {
      if (it.products.digiflazz?.deviceId) {
        const digiflazz = it.products.digiflazz;
        deviceInfo.push(`Digiflazz: ${escapeHtml(digiflazz.deviceName || "")}<br><span class="small">${escapeHtml(digiflazz.deviceId)}</span>`);
      }

      if (it.products.whatsapp?.deviceId) {
        const whatsapp = it.products.whatsapp;
        deviceInfo.push(`WhatsApp: ${escapeHtml(whatsapp.deviceName || "")}<br><span class="small">${escapeHtml(whatsapp.deviceId)}</span>`);
      }

      if (it.products.telegram?.deviceId) {
        const telegram = it.products.telegram;
        deviceInfo.push(`Telegram: ${escapeHtml(telegram.deviceName || "")}<br><span class="small">${escapeHtml(telegram.deviceId)}</span>`);
      }
    }

    if (deviceInfo.length === 0 && it.deviceId) {
      deviceInfo.push(`Digiflazz: ${escapeHtml(it.deviceName || "")}<br><span class="small">${escapeHtml(it.deviceId)}</span>`);
    }

    const deviceDisplay = deviceInfo.length > 0
      ? deviceInfo.join("<br><br>")
      : "<span class='small'>-</span>";

    const firstActivated = it.firstActivated || (it.products?.digiflazz?.firstActivated);
    const lastCheckin = it.lastCheckin || (it.products?.digiflazz?.lastCheckin);

    const planBadge = it.plan
      ? `<span class="plan-badge">${escapeHtml(it.plan)}</span>`
      : `<span class="plan-badge none">no plan</span>`;

    let expiryText = "Tanpa expiry";
    if (it.expiresAt) {
      expiryText = it.expired ? "Expired" : `s/d ${formatDate(it.expiresAt)}`;
    }

    const statusClass = it.status === "active" ? "status-active" : it.status === "unused" ? "status-unused" : "status-other";

    tr.innerHTML = `
      <td>${escapeHtml(it.licenseKey)}</td>
      <td>${escapeHtml(it.ownerEmail || "-")}</td>
      <td class="${statusClass}">${escapeHtml(it.status)}</td>
      <td>${planBadge}<br><span class="small">${expiryText}</span></td>
      <td>${deviceDisplay}</td>
      <td>
        <span class="small">Aktif: ${firstActivated ? new Date(firstActivated).toLocaleString("id-ID") : "-"}</span><br>
        <span class="small">Last: ${lastCheckin ? new Date(lastCheckin).toLocaleString("id-ID") : "-"}</span>
      </td>
    `;

    tr.addEventListener("click", () => {
      $("f-licenseKey").value = it.licenseKey;
      $("f-ownerEmail").value = it.ownerEmail || "";
      $("f-status").value = it.status || "unused";
      $("f-plan").value = it.plan || "";
      $("f-expiry").value = toLocalInput(it.expiresAt);
      $("admin-msg").textContent = "License dimuat ke form. Edit lalu klik Simpan / Update.";
    });

    tbody.appendChild(tr);
  });
}

function updateStats(items) {
  const total = items.length;
  const active = items.filter(item => item.status === "active").length;
  const unused = items.filter(item => item.status === "unused").length;

  $("total-licenses").textContent = total;
  $("active-licenses").textContent = active;
  $("unused-licenses").textContent = unused;
}

async function loadLicenses() {
  $("admin-msg").textContent = "Memuat daftar license...";

  try {
    const { status, data } = await apiFetch("/api/admin/licenses-list");

    if (!data.ok || status !== 200) {
      $("admin-msg").textContent = "Gagal load license: " + (data.message || "Unknown error");
      return;
    }

    $("admin-msg").textContent = "";
    const items = data.items || [];
    renderLicenses(items);
    updateStats(items);
  } catch (error) {
    $("admin-msg").textContent = "Error loading licenses: " + error.message;
  }
}

async function saveLicense() {
  const licenseKey = $("f-licenseKey").value.trim();
  const ownerEmail = $("f-ownerEmail").value.trim();
  const status = $("f-status").value;
  const plan = $("f-plan").value;
  const expiryValue = $("f-expiry").value;
  const expiresAt = expiryValue ? new Date(expiryValue).toISOString() : null;

  if (!licenseKey) {
    $("admin-msg").textContent = "License key wajib diisi.";
    return;
  }

  $("admin-msg").textContent = "Menyimpan license...";

  try {
    const { status: st, data } = await apiFetch("/api/admin/license-save", {
      method: "POST",
      body: { licenseKey, ownerEmail, status, plan, expiresAt }
    });

    if (!data.ok || st !== 200) {
      $("admin-msg").textContent = "Gagal simpan license: " + (data.message || "Unknown error");
      return;
    }

    $("admin-msg").textContent = "License tersimpan.";
    loadLicenses();
  } catch (error) {
    $("admin-msg").textContent = "Error saving license: " + error.message;
  }
}

async function deleteLicense() {
  const licenseKey = $("f-licenseKey").value.trim();
  if (!licenseKey) {
    $("admin-msg").textContent = "Isi license key yang mau dihapus.";
    return;
  }

  if (!confirm("Yakin hapus license: " + licenseKey + " ?")) return;

  $("admin-msg").textContent = "Menghapus license...";

  try {
    const { status: st, data } = await apiFetch("/api/admin/license-delete", {
      method: "POST",
      body: { licenseKey }
    });

    if (!data.ok || st !== 200) {
      $("admin-msg").textContent = "Gagal hapus license: " + (data.message || "Unknown error");
      return;
    }

    $("admin-msg").textContent = "License dihapus.";
    $("f-licenseKey").value = "";
    $("f-ownerEmail").value = "";
    $("f-status").value = "unused";
    $("f-plan").value = "";
    $("f-expiry").value = "";
    loadLicenses();
  } catch (error) {
    $("admin-msg").textContent = "Error deleting license: " + error.message;
  }
}

function clearForm() {
  $("f-licenseKey").value = "";
  $("f-ownerEmail").value = "";
  $("f-status").value = "unused";
  $("f-plan").value = "";
  $("f-expiry").value = "";
  $("admin-msg").textContent = "Form dibersihkan.";
}

let lastBulkKeys = [];

function renderBulkKeys(keys) {
  lastBulkKeys = keys || [];
  const box = $("bulk-keys");
  const result = $("bulk-result");
  box.innerHTML = "";
  lastBulkKeys.forEach(k => {
    const span = document.createElement("span");
    span.textContent = k;
    box.appendChild(span);
  });
  result.style.display = lastBulkKeys.length ? "block" : "none";
}

async function bulkGenerate() {
  const count = parseInt($("f-bulk-count").value, 10) || 0;
  const prefix = $("f-bulk-prefix").value.trim() || "GEEKZ";
  const plan = $("f-bulk-plan").value;
  const durationDays = parseInt($("f-bulk-days").value, 10) || 0;
  const ownerEmail = $("f-bulk-email").value.trim();

  if (count < 1 || count > 500) {
    $("bulk-msg").textContent = "Jumlah harus antara 1 sampai 500.";
    return;
  }

  $("bulk-msg").textContent = "Membuat license...";

  try {
    const { status: st, data } = await apiFetch("/api/admin/license-bulk-generate", {
      method: "POST",
      body: { count, prefix, plan, durationDays, ownerEmail }
    });

    if (!data.ok || st !== 200) {
      $("bulk-msg").textContent = "Gagal generate: " + (data.message || "Unknown error");
      return;
    }

    $("bulk-msg").textContent = `Berhasil membuat ${data.keys.length} license.`;
    renderBulkKeys(data.keys);
    loadLicenses();
  } catch (error) {
    $("bulk-msg").textContent = "Error: " + error.message;
  }
}

async function copyBulkKeys() {
  if (!lastBulkKeys.length) return;
  const text = lastBulkKeys.join("\n");

  try {
    await navigator.clipboard.writeText(text);
    $("bulk-msg").textContent = "Semua license disalin ke clipboard.";
  } catch (error) {
    $("bulk-msg").textContent = "Gagal menyalin. Salin manual dari daftar.";
  }
}

function initEventListeners() {
  const btnLogin = $("btn-login");
  const btnLogout = $("btn-logout");
  const btnSave = $("btn-save");
  const btnDelete = $("btn-delete");
  const btnClear = $("btn-clear");
  const btnBulkGenerate = $("btn-bulk-generate");
  const btnBulkCopy = $("btn-bulk-copy");
  const adminPass = $("admin-pass");

  if (btnLogin) btnLogin.addEventListener("click", tryLogin);
  if (btnLogout) btnLogout.addEventListener("click", logout);

  if (adminPass) {
    adminPass.addEventListener("keydown", e => {
      if (e.key === "Enter") tryLogin();
    });
  }

  if (btnSave) btnSave.addEventListener("click", saveLicense);
  if (btnDelete) btnDelete.addEventListener("click", deleteLicense);
  if (btnClear) btnClear.addEventListener("click", clearForm);
  if (btnBulkGenerate) btnBulkGenerate.addEventListener("click", bulkGenerate);
  if (btnBulkCopy) btnBulkCopy.addEventListener("click", copyBulkKeys);
}

function checkAuthStatus() {
  const token = getAdminToken();

  if (token) {
    showAdminPanel();
    loadLicenses();
  } else {
    showLoginPanel();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  initEventListeners();
  checkAuthStatus();
});
