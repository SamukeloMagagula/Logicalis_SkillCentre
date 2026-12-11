// Pure utility helpers used across the app.
// Loaded before app.js; everything here is attached to the global scope
// so the rest of app.js can keep calling these by name without imports.
//
// Depends only on window.CONFIG (loaded by config.js, which must come first).

// ---------- Dates ----------
const today = () => new Date().toISOString().slice(0, 10);

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d - now) / (1000 * 60 * 60 * 24));
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// Accepts Date, Excel serial number, or parseable string.
function toISODate(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
  }
  const d = new Date(v);
  if (!isNaN(d)) return d.toISOString().slice(0, 10);
  return '';
}

// ---------- Currency ----------
function currencySymbol(code) {
  const c = (window.CONFIG.currencies || []).find(x => x.code === code);
  return c ? c.symbol : (code || '');
}

function fmtPrice(v, code) {
  if (v === '' || v == null) return '—';
  const n = Number(v);
  if (!isFinite(n)) return escapeHtml(String(v));
  const sym = currencySymbol(code || window.CONFIG.defaultCurrency || 'ZAR');
  return `${sym} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ---------- Catalog lookups ----------
function vendorOf(certName) {
  const c = (window.CONFIG.certs || []).find(x => x.name === certName);
  return c ? c.vendor : '';
}

// ---------- HTML escaping ----------
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

// ---------- Collection helpers ----------
function countBy(arr, keyFn) {
  const m = new Map();
  arr.forEach(x => {
    const k = keyFn(x) || 'Unassigned';
    m.set(k, (m.get(k) || 0) + 1);
  });
  return m;
}

// ---------- Import helpers ----------
function normHeader(h) {
  return String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normaliseStatus(raw) {
  const statuses = window.CONFIG.statuses || [];
  if (!raw) return 'Studying';
  const s = String(raw).trim().toLowerCase();
  const hit = statuses.find(x => x.toLowerCase() === s);
  if (hit) return hit;
  if (/pass|complete|achiev/.test(s)) return 'Passed';
  if (/book|schedul/.test(s)) return 'Booked';
  if (/stud|prep|progress/.test(s)) return 'Studying';
  if (/fail/.test(s)) return 'Failed';
  if (/expir|laps/.test(s)) return 'Expired';
  return statuses[0] || 'Studying';
}

// ---------- Downloads ----------
function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
