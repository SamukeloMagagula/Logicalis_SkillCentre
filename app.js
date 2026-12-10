// LogicalisSkillCentre — vanilla JS frontend, PHP+MariaDB backend
const state = {
  people: [],
  roadmaps: [],
  activeTab: 'overview',
  editingPersonId: null,
  editingCert: null,
  peopleFilters: { department: '', vendor: '', status: '', sortBy: 'name' },
  progressDept: '',
  expiringDept: '',
  skillsDept: '',
  kpiFilters: { department: '', status: '' },
  roadmapFilters: { department: '', role: '' }
};

// ---------- API client ----------
const CSRF = document.querySelector('meta[name="csrf-token"]')?.content || '';

async function api(url, opts = {}) {
  const init = { credentials: 'same-origin', headers: {}, ...opts };
  if (init.body && typeof init.body !== 'string') init.body = JSON.stringify(init.body);
  if (init.body) init.headers['Content-Type'] = 'application/json';
  if (init.method && init.method !== 'GET') init.headers['X-CSRF-Token'] = CSRF;
  const res = await fetch(url, init);
  if (res.status === 401) { window.location.href = 'login.php'; throw new Error('Not authenticated'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.detail || `HTTP ${res.status}`);
  return data;
}

async function reloadPeople() {
  const [people, roadmaps] = await Promise.all([
    api('api/people.php'),
    api('api/roadmap.php').catch(() => [])
  ]);
  state.people = people;
  state.roadmaps = Array.isArray(roadmaps) ? roadmaps : [];
  render();
}

function roadmapFor(personId) {
  return state.roadmaps.find(r => Number(r.person_id) === Number(personId)) || null;
}

// ---------- Helpers ----------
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

function vendorOf(certName) {
  const c = (window.CONFIG.certs || []).find(x => x.name === certName);
  return c ? c.vendor : '';
}

// ---------- Vendor badges ----------
const VENDOR_LOGOS = {
  'Cisco':           'cisco.png',
  'Microsoft Azure': 'microsoft-azure.png',
  'AWS':             'aws.png',
  'Fortinet':        'fortinet.png',
  'VMware':          'vmware.png',
  'Palo Alto':       'palo-alto.png',
  'Huawei':          'huawei.png',
  'Oracle':          'oracle.png',
  'Juniper':         'juniper.png',
  'Commvault':       'commvault.png',
  'Other':           'other.png',
};

// Cache which logo files have 404'd so we only try each once
const _logoMissing = new Set();

function certBadge(certName, vendor) {
  const cat = (window.CONFIG.certs || []).find(x => x.name === certName);
  const file = cat && cat.logoFile;
  if (file) {
    const v = vendor || (cat && cat.vendor) || '';
    return `<img src="assets/certs/${file}" alt="${escapeAttr(certName)}" class="cert-logo" title="${escapeAttr(certName)}"
             data-vendor-fallback="${escapeAttr(v)}"
             onerror="this.replaceWith(vendorChipFor(this.dataset.vendorFallback))">`;
  }
  return vendorBadge(vendor || (cat && cat.vendor) || '');
}

function vendorBadge(vendor) {
  const name = vendor || 'Other';
  const file = VENDOR_LOGOS[name];
  if (file && !_logoMissing.has(file)) {
    return `<img src="assets/vendors/${file}" alt="${escapeAttr(name)}" class="vendor-logo" title="${escapeAttr(name)}"
             data-vendor-fallback="${escapeAttr(name)}"
             onerror="this.replaceWith(vendorChipFor(this.dataset.vendorFallback))">`;
  }
  return vendorChipHtml(name);
}

function vendorChipHtml(name) {
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?';
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return `<span class="vendor-chip" style="background: hsl(${hue}, 60%, 32%);" title="${escapeAttr(name)}">${escapeHtml(letter)}</span>`;
}

// Called from the img onerror above; must return a real DOM node
function vendorChipFor(name) {
  const file = VENDOR_LOGOS[name];
  if (file) _logoMissing.add(file);
  const tmp = document.createElement('span');
  tmp.outerHTML = vendorChipHtml(name);
  const wrap = document.createElement('div');
  wrap.innerHTML = vendorChipHtml(name);
  return wrap.firstChild;
}

// ---------- Rendering ----------
function render() {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === state.activeTab);
  });
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.style.display = p.dataset.tab === state.activeTab ? 'block' : 'none';
  });

  renderPeople();
  renderInProgress();
  renderExpiring();
  renderKpis();
  renderSkills();
  renderRoadmaps();
  renderSummary();
  if (state.activeTab === 'overview') renderOverview();
}

// ---------- Toasts ----------
function toast(msg, kind = 'info', title = '') {
  const root = document.getElementById('toast-root');
  if (!root) { console.log(`[${kind}] ${title} ${msg}`); return; }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `${title ? `<div class="toast-title">${escapeHtml(title)}</div>` : ''}<div class="toast-body">${escapeHtml(msg)}</div>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.2s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 200);
  }, 3200);
}

// ---------- Overview / Charts ----------
const _charts = {};
const PALETTE = ['#D7141A', '#0A0A0A', '#047857', '#B45309', '#3730A3', '#7C3AED', '#DB2777', '#0891B2', '#65A30D', '#9333EA'];

function destroyChart(key) {
  if (_charts[key]) { _charts[key].destroy(); _charts[key] = null; }
}

function countBy(arr, keyFn) {
  const m = new Map();
  arr.forEach(x => {
    const k = keyFn(x) || 'Unassigned';
    m.set(k, (m.get(k) || 0) + 1);
  });
  return m;
}

function renderOverview() {
  if (typeof Chart === 'undefined') return;
  const allCerts = state.people.flatMap(p => p.certs.map(c => ({ c, p })));
  const passedCerts = allCerts.filter(x => x.c.status === 'Passed');
  const today = new Date();
  const yearStart = `${today.getFullYear()}-01-01`;
  const d30 = today.toISOString().slice(0, 10);
  const d30Plus = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);

  // ---------- HERO BAND ----------
  const finished = allCerts.filter(x => x.c.status === 'Passed' || x.c.status === 'Failed').length;
  const passedAll = passedCerts.length;
  const passRate = finished === 0 ? 0 : Math.round((passedAll / finished) * 100);
  const passedYtd = passedCerts.filter(x => x.c.passedDate && x.c.passedDate >= yearStart);
  const peopleWithPassYtd = new Set(passedYtd.map(x => x.p.id)).size;

  const expiring30 = passedCerts.filter(x => x.c.expiryDate && x.c.expiryDate >= d30 && x.c.expiryDate <= d30Plus);
  const expiring90 = passedCerts.filter(x => {
    if (!x.c.expiryDate) return false;
    const d = daysUntil(x.c.expiryDate);
    return d !== null && d >= 0 && d <= 90;
  });

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('hero-pass-rate', `${passRate}%`);
  set('hero-pass-rate-sub', `${passedAll} passed · ${finished} attempts`);
  set('hero-passed-ytd', passedYtd.length);
  set('hero-passed-ytd-sub', `across ${peopleWithPassYtd} ${peopleWithPassYtd === 1 ? 'person' : 'people'}`);
  set('hero-expiring-30', expiring30.length);
  set('hero-expiring-30-sub', `${expiring90.length} in next 90 days`);

  // ---------- TREND: passes per month, last 12 months ----------
  const trendBuckets = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    trendBuckets.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
                        label: d.toLocaleString('en', { month: 'short', year: '2-digit' }),
                        count: 0 });
  }
  const trendMap = new Map(trendBuckets.map(b => [b.key, b]));
  passedCerts.forEach(x => {
    if (!x.c.passedDate) return;
    const b = trendMap.get(x.c.passedDate.slice(0, 7));
    if (b) b.count++;
  });
  renderChart('chart-passes-trend', 'line', {
    labels: trendBuckets.map(b => b.label),
    datasets: [{
      label: 'Passes',
      data: trendBuckets.map(b => b.count),
      borderColor: '#D7141A',
      backgroundColor: 'rgba(215, 20, 26, 0.12)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
      pointBackgroundColor: '#D7141A',
      borderWidth: 2
    }]
  }, { plugins: { legend: { display: false } } });

  // ---------- 2x2 charts ----------
  const byVendor = countBy(passedCerts, x => x.c.vendor);
  renderChart('chart-vendor', 'bar', {
    labels: [...byVendor.keys()],
    datasets: [{ label: 'Passes', data: [...byVendor.values()], backgroundColor: PALETTE[0], borderRadius: 4 }]
  }, { plugins: { legend: { display: false } } });

  const byDept = countBy(passedCerts, x => x.p.department);
  renderChart('chart-department', 'bar', {
    labels: [...byDept.keys()],
    datasets: [{ label: 'Passes', data: [...byDept.values()], backgroundColor: PALETTE[2], borderRadius: 4 }]
  }, { indexAxis: 'y', plugins: { legend: { display: false } } });

  const kpiCounts = { Achieved: 0, 'On Track': 0, 'At Risk': 0, Missed: 0 };
  state.people.forEach(p => { kpiCounts[kpiFor(p).status]++; });
  renderChart('chart-kpi', 'doughnut', {
    labels: Object.keys(kpiCounts),
    datasets: [{ data: Object.values(kpiCounts), backgroundColor: ['#047857', '#4B5563', '#B45309', '#991B1B'], borderWidth: 0 }]
  }, { cutout: '65%', plugins: { legend: { position: 'bottom' } } });

  // Expiry timeline
  const expBuckets = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    expBuckets.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
                      label: d.toLocaleString('en', { month: 'short', year: '2-digit' }),
                      count: 0 });
  }
  const expMap = new Map(expBuckets.map(b => [b.key, b]));
  passedCerts.forEach(x => {
    if (!x.c.expiryDate) return;
    const b = expMap.get(x.c.expiryDate.slice(0, 7));
    if (b) b.count++;
  });
  renderChart('chart-expiry', 'bar', {
    labels: expBuckets.map(b => b.label),
    datasets: [{ label: 'Expiring', data: expBuckets.map(b => b.count),
                 backgroundColor: expBuckets.map((_, i) => i < 3 ? '#D7141A' : i < 6 ? '#B45309' : '#4B5563'),
                 borderRadius: 4 }]
  }, { plugins: { legend: { display: false } } });

  // ---------- TALENT: qualifications chart ----------
  const allQuals = state.people.flatMap(p => p.qualifications || []);
  const byInst = countBy(allQuals, q => q.institution);
  const topInst = [...byInst.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  renderChart('chart-qualifications', 'bar', {
    labels: topInst.map(([k]) => k),
    datasets: [{ label: 'People', data: topInst.map(([, v]) => v), backgroundColor: PALETTE[4], borderRadius: 4 }]
  }, { indexAxis: 'y', plugins: { legend: { display: false } } });

  // ---------- Top performers ----------
  const tpBox = document.getElementById('top-performers');
  if (tpBox) {
    const scored = state.people
      .map(p => ({ p, passed: p.certs.filter(c => c.status === 'Passed').length }))
      .filter(x => x.passed > 0)
      .sort((a, b) => b.passed - a.passed)
      .slice(0, 10);
    if (scored.length === 0) {
      tpBox.innerHTML = `<div style="color: var(--muted);">No passed certs yet.</div>`;
    } else {
      const max = scored[0].passed;
      tpBox.innerHTML = scored.map(({ p, passed }) => `
        <div class="tp-row" data-pid="${p.id}" onclick="openPersonProfile(this.dataset.pid)" style="cursor:pointer;">
          <div class="tp-name">${escapeHtml(p.name)}</div>
          <div class="tp-bar"><div class="tp-bar-fill" style="width: ${(passed / max) * 100}%;"></div></div>
          <div class="tp-count">${passed}</div>
        </div>
      `).join('');
    }
  }

  // ---------- ACTION NEEDED ----------
  renderActionBand(expiring30);
}

function renderActionBand(expiring30) {
  const box = document.getElementById('action-band');
  if (!box) return;
  const topExpiring = expiring30
    .map(x => ({ person: x.p, cert: x.c, days: daysUntil(x.c.expiryDate) }))
    .sort((a, b) => a.days - b.days)
    .slice(0, 5);
  const atRisk = state.people
    .map(p => ({ p, k: kpiFor(p) }))
    .filter(x => x.k.status === 'At Risk' || x.k.status === 'Missed')
    .slice(0, 3);

  if (topExpiring.length === 0 && atRisk.length === 0) {
    box.innerHTML = `
      <div class="action-card action-ok">
        <div class="action-title">✓ All clear</div>
        <div class="action-sub">No certs expiring in the next 30 days and no KPIs at risk.</div>
      </div>`;
    return;
  }

  box.innerHTML = `
    <div class="action-card">
      <div class="action-title">⚠ Action Needed</div>
      <div class="action-grid">
        <div>
          <div class="action-sub-title">Top ${topExpiring.length} expiring in 30 days</div>
          ${topExpiring.length === 0
            ? '<div class="action-empty">None.</div>'
            : `<ul class="action-list">
                ${topExpiring.map(x => `
                  <li data-pid="${x.person.id}" onclick="openPersonProfile(this.dataset.pid)">
                    <span class="action-name">${escapeHtml(x.person.name)}</span>
                    <span class="action-meta">${escapeHtml(x.cert.name)} · <strong>${x.days}d</strong></span>
                  </li>`).join('')}
              </ul>`}
        </div>
        <div>
          <div class="action-sub-title">KPIs at risk / missed</div>
          ${atRisk.length === 0
            ? '<div class="action-empty">None.</div>'
            : `<ul class="action-list">
                ${atRisk.map(({ p, k }) => `
                  <li data-pid="${p.id}" onclick="openPersonProfile(this.dataset.pid)">
                    <span class="action-name">${escapeHtml(p.name)}</span>
                    <span class="action-meta">${k.achieved}/${k.target} · <strong>${k.status}</strong></span>
                  </li>`).join('')}
              </ul>`}
        </div>
      </div>
    </div>
  `;
}

function renderChart(id, type, data, extraOpts = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  destroyChart(id);
  _charts[id] = new Chart(el, {
    type, data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: type === 'bar' ? {
        x: { grid: { color: '#F3F4F6' }, ticks: { color: '#6B7280' } },
        y: { grid: { color: '#F3F4F6' }, ticks: { color: '#6B7280', precision: 0 } }
      } : undefined,
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 12 } } },
        tooltip: { backgroundColor: '#0A0A0A', titleColor: '#fff', bodyColor: '#fff', padding: 8 }
      },
      ...extraOpts
    }
  });
}

// ---------- KPI logic ----------
function defaultKpi() {
  const y = new Date().getFullYear();
  return { target: 4, startDate: `${y}-01-01`, deadline: `${y}-12-31` };
}

function kpiFor(p) {
  const k = p.kpi || defaultKpi();
  const start = k.startDate || '';
  const end = k.deadline || '';
  const achievedCerts = p.certs.filter(c =>
    c.status === 'Passed'
    && c.passedDate
    && (!start || c.passedDate >= start)
    && (!end   || c.passedDate <= end)
  );
  const achieved = achievedCerts.length;
  const target = Math.max(0, +k.target || 0);
  const remaining = Math.max(0, target - achieved);
  const pct = target === 0 ? 100 : Math.min(100, Math.round((achieved / target) * 100));
  const days = daysUntil(end);
  let status;
  if (achieved >= target) status = 'Achieved';
  else if (days !== null && days < 0) status = 'Missed';
  else {
    // At risk if remaining > days-left/30 (rough: less than one cert per month window)
    // Simpler: at risk if less than 30 days left AND not yet achieved
    if (days !== null && days <= 30) status = 'At Risk';
    else status = 'On Track';
  }
  return { target, achieved, remaining, pct, days, status, start, end, achievedCerts };
}

function renderKpis() {
  const box = document.getElementById('kpi-list');
  if (!box) return;
  const f = state.kpiFilters;
  const rows = state.people
    .filter(p => !f.department || (p.department || '') === f.department)
    .map(p => ({ p, k: kpiFor(p) }))
    .filter(x => !f.status || x.k.status === f.status);

  // Summary tiles
  const counts = { Achieved: 0, 'On Track': 0, 'At Risk': 0, Missed: 0 };
  state.people
    .filter(p => !f.department || (p.department || '') === f.department)
    .forEach(p => { counts[kpiFor(p).status]++; });
  document.getElementById('kpi-stat-achieved').textContent = counts['Achieved'];
  document.getElementById('kpi-stat-ontrack').textContent = counts['On Track'];
  document.getElementById('kpi-stat-risk').textContent = counts['At Risk'];
  document.getElementById('kpi-stat-missed').textContent = counts['Missed'];

  if (rows.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">No people match the filter.</div>`;
    return;
  }

  // Group by department
  const groups = new Map();
  rows.forEach(({ p, k }) => {
    const key = p.department || 'Unassigned';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ p, k });
  });
  const order = [...(window.CONFIG.departments || [])];
  const sortedKeys = [
    ...order.filter(d => groups.has(d)),
    ...[...groups.keys()].filter(k => !order.includes(k) && k !== 'Unassigned').sort(),
    ...(groups.has('Unassigned') ? ['Unassigned'] : [])
  ];

  box.innerHTML = sortedKeys.map(dept => {
    const items = groups.get(dept);
    return `
      <section class="dept-group">
        <div class="dept-header">
          <h3>${escapeHtml(dept)}</h3>
          <span class="dept-count">${items.length} ${items.length === 1 ? 'person' : 'people'}</span>
        </div>
        <div class="card">
          <table class="w-full text-sm">
            <thead>
              <tr style="color: var(--muted); text-align: left;">
                <th class="py-2">Person</th>
                <th class="py-2">Manager</th>
                <th class="py-2">Progress</th>
                <th class="py-2">Target</th>
                <th class="py-2">Deadline</th>
                <th class="py-2">Days Left</th>
                <th class="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(({ p, k }) => kpiRow(p, k)).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }).join('');
}

function kpiRow(p, k) {
  const barCls = k.status === 'Achieved' ? 'bar-achieved'
    : k.status === 'Missed'   ? 'bar-missed'
    : k.status === 'At Risk'  ? 'bar-risk'
    : 'bar-ontrack';
  const daysTxt = k.days === null ? '—'
    : k.days < 0 ? `<span style="color: var(--accent);">${-k.days}d over</span>`
    : `${k.days}d`;
  return `
    <tr style="border-top: 1px solid var(--border);">
      <td class="py-2 font-medium">${escapeHtml(p.name)}</td>
      <td class="py-2">${escapeHtml(p.manager || '—')}</td>
      <td class="py-2" style="min-width: 200px;">
        <div class="kpi-bar"><div class="kpi-bar-fill ${barCls}" style="width: ${k.pct}%;"></div></div>
        <div class="text-xs mt-1" style="color: var(--muted);">${k.achieved} of ${k.target} · ${k.pct}%</div>
      </td>
      <td class="py-2">${k.target}</td>
      <td class="py-2">${fmtDate(k.end)}</td>
      <td class="py-2">${daysTxt}</td>
      <td class="py-2"><span class="kpi-pill kpi-${k.status.replace(/\s/g, '-')}">${k.status}</span></td>
    </tr>
  `;
}

function renderSummary() {
  const total = state.people.length;
  const certsCount = state.people.reduce((n, p) => n + p.certs.length, 0);
  const inProgress = state.people.reduce((n, p) =>
    n + p.certs.filter(c => c.status === 'Booked' || c.status === 'Studying').length, 0);
  const expiring = state.people.reduce((n, p) =>
    n + p.certs.filter(c => {
      if (c.status !== 'Passed' || !c.expiryDate) return false;
      const d = daysUntil(c.expiryDate);
      return d !== null && d >= 0 && d <= 90;
    }).length, 0);

  const yearStart = `${new Date().getFullYear()}-01-01`;
  let passedYtd = 0, finishedAttempts = 0, passedAll = 0;
  state.people.forEach(p => p.certs.forEach(c => {
    if (c.status === 'Passed' && c.passedDate && c.passedDate >= yearStart) passedYtd++;
    if (c.status === 'Passed' || c.status === 'Failed') finishedAttempts++;
    if (c.status === 'Passed') passedAll++;
  }));
  const passRate = finishedAttempts === 0 ? 0 : Math.round((passedAll / finishedAttempts) * 100);

  document.getElementById('stat-people').textContent = total;
  document.getElementById('stat-certs').textContent = certsCount;
  document.getElementById('stat-progress').textContent = inProgress;
  document.getElementById('stat-expiring').textContent = expiring;
  const pYtd = document.getElementById('stat-passed-ytd');
  const pRate = document.getElementById('stat-pass-rate');
  if (pYtd)  pYtd.textContent  = passedYtd;
  if (pRate) pRate.textContent = `${passRate}%`;
}

function mostRecentExamDate(p) {
  let best = '';
  p.certs.forEach(c => {
    const d = c.passedDate || c.examDate || '';
    if (d && d > best) best = d;
  });
  return best;
}

function renderPeople() {
  const q = (document.getElementById('search-input').value || '').toLowerCase();
  const f = state.peopleFilters;
  const list = document.getElementById('people-list');
  let filtered = state.people.filter(p => {
    if (q) {
      const hit = p.name.toLowerCase().includes(q)
        || p.certs.some(c => c.name.toLowerCase().includes(q));
      if (!hit) return false;
    }
    if (f.department && (p.department || '') !== f.department) return false;
    if (f.vendor && !p.certs.some(c => c.vendor === f.vendor)) return false;
    if (f.status && !p.certs.some(c => c.status === f.status)) return false;
    return true;
  });
  if (f.sortBy === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (f.sortBy === 'certs') {
    filtered.sort((a, b) => b.certs.length - a.certs.length);
  } else if (f.sortBy === 'recent') {
    filtered.sort((a, b) => mostRecentExamDate(b).localeCompare(mostRecentExamDate(a)));
  }

  renderChips();

  if (filtered.length === 0) {
    list.innerHTML = `<div class="card text-center" style="color: var(--muted);">
      ${state.people.length === 0 ? 'No people yet. Click <b>Add Person</b> to start.' : 'No matches.'}
    </div>`;
    return;
  }

  // Group by department
  const groups = new Map();
  filtered.forEach(p => {
    const key = p.department || 'Unassigned';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  // Order: config.departments order first, then any extras, then "Unassigned" last
  const order = [...(window.CONFIG.departments || [])];
  const sortedKeys = [
    ...order.filter(d => groups.has(d)),
    ...[...groups.keys()].filter(k => !order.includes(k) && k !== 'Unassigned').sort(),
    ...(groups.has('Unassigned') ? ['Unassigned'] : [])
  ];

  list.innerHTML = sortedKeys.map(dept => {
    const people = groups.get(dept);
    const certCount = people.reduce((n, x) => n + x.certs.length, 0);
    return `
      <section class="dept-group">
        <div class="dept-header">
          <h3>${escapeHtml(dept)}</h3>
          <span class="dept-count">${people.length} ${people.length === 1 ? 'person' : 'people'} · ${certCount} certs</span>
        </div>
        <div class="people-grid">
          ${people.map(p => personTile(p)).join('')}
        </div>
      </section>
    `;
  }).join('');
}

function personInitials(name) {
  return (name || '?').trim().split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase() || '?';
}

function personTile(p) {
  const passed = p.certs.filter(c => c.status === 'Passed');
  const previewBadges = passed.slice(0, 3)
    .map(c => `<span class="tile-badge">${certBadge(c.name, c.vendor)}</span>`)
    .join('');
  const extra = passed.length > 3 ? `<span class="tile-more">+${passed.length - 3}</span>` : '';
  const hue = [...p.name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return `
    <button type="button" class="person-tile" onclick="openPersonProfile(${p.id})">
      <div class="tile-avatar" style="background: hsl(${hue}, 55%, 35%);">${escapeHtml(personInitials(p.name))}</div>
      <div class="tile-name">${escapeHtml(p.name)}</div>
      <div class="tile-sub">${escapeHtml(p.title || '—')}</div>
      <div class="tile-stats">
        <span class="tile-stat"><b>${passed.length}</b> passed</span>
        <span class="tile-dot">·</span>
        <span class="tile-stat"><b>${p.certs.length}</b> total</span>
      </div>
      <div class="tile-badges">${previewBadges}${extra}</div>
    </button>
  `;
}

function openPersonProfile(id) {
  id = Number(id);
  const p = state.people.find(x => x.id === id);
  if (!p) return;
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal modal-wide">
        <div class="flex justify-between items-start mb-4">
          <div>
            <h2 class="text-lg font-semibold">${escapeHtml(p.name)}</h2>
            <div class="text-sm" style="color: var(--muted);">
              ${escapeHtml(p.title || '—')} · ${escapeHtml(p.department || '—')} · ${escapeHtml(p.office || '—')}
              ${p.manager ? ' · Manager: ' + escapeHtml(p.manager) : ''}
              ${p.email ? ' · ' + escapeHtml(p.email) : ''}
            </div>
          </div>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        ${personCardBody(p)}
        <div class="flex justify-end gap-2 mt-6">
          <button class="px-3 py-2 rounded border" style="color:#991B1B;" onclick="deletePerson(${p.id})">Delete person</button>
          <button class="px-3 py-2 rounded border" onclick="openPerson(${p.id})">Edit details</button>
        </div>
      </div>
    </div>
  `;
}

function personCardBody(p) {
  const passed = p.certs.filter(c => c.status === 'Passed');
  const wallHtml = passed.length === 0 ? '' : `
    <div class="trophy-wall">
      ${passed.map(c => `
        <div class="trophy" title="${escapeAttr(c.name)}${c.passedDate ? ' — passed ' + fmtDate(c.passedDate) : ''}">
          <div class="trophy-img">${certBadge(c.name, c.vendor)}</div>
          <div class="trophy-name">${escapeHtml(c.name)}</div>
        </div>
      `).join('')}
    </div>
  `;
  return `
    ${wallHtml}
    ${roadmapBlockForProfile(p)}
    ${qualificationsBlockForProfile(p)}
    <div class="mt-3">
      <div class="flex justify-between items-center mb-2">
        <div class="text-sm font-medium">Certifications (${p.certs.length})</div>
        <button class="text-sm btn-accent px-3 py-1 rounded" onclick="openCert(${p.id}, null)">+ Add Cert</button>
      </div>
      ${p.certs.length === 0
        ? '<div class="text-sm" style="color: var(--muted);">No certs yet.</div>'
        : `<table class="w-full text-sm">
            <thead>
              <tr style="color: var(--muted); text-align: left;">
                <th class="py-1">Cert</th>
                <th class="py-1">Price</th>
                <th class="py-1">Vendor</th>
                <th class="py-1">Status</th>
                <th class="py-1">Date</th>
                <th class="py-1">Expires</th>
                <th class="py-1"></th>
              </tr>
            </thead>
            <tbody>
              ${p.certs.map(c => rowCert(p, c)).join('')}
            </tbody>
          </table>`
      }
    </div>
  `;
}


function rowCert(p, c) {
  const dateCell = c.status === 'Passed' ? fmtDate(c.passedDate)
    : (c.status === 'Booked' || c.status === 'Studying') ? fmtDate(c.examDate)
    : '—';
  const expiry = c.expiryDate ? fmtDate(c.expiryDate) : '—';
  const d = c.status === 'Passed' ? daysUntil(c.expiryDate) : null;
  const rowCls = d !== null && d < 0 ? 'expired-row' : (d !== null && d <= 90 ? 'warn-row' : '');
  return `
    <tr class="${rowCls}" style="border-top: 1px solid var(--border);">
      <td class="py-2"><span class="cert-cell">${certBadge(c.name, c.vendor)}<span>${escapeHtml(c.name)}</span></span></td>
      <td class="py-2">${fmtPrice(c.price, c.currency)}</td>
      <td class="py-2" style="color: var(--muted);">${escapeHtml(c.vendor || '')}</td>
      <td class="py-2"><span class="status-pill status-${c.status}">${c.status}</span></td>
      <td class="py-2">${dateCell}</td>
      <td class="py-2">${expiry}${d !== null && d >= 0 && d <= 90 ? ` <span style="color:#B45309;">(${d}d)</span>` : ''}${d !== null && d < 0 ? ' <span style="color:#991B1B;">(expired)</span>' : ''}</td>
      <td class="py-2 text-right">
        <button class="text-xs px-2 py-1 rounded border" onclick="openCert(${p.id}, ${c.id})">Edit</button>
        <button class="text-xs px-2 py-1 rounded border" style="color:#991B1B;" onclick="deleteCert(${p.id}, ${c.id})">×</button>
      </td>
    </tr>
  `;
}

function renderInProgress() {
  const box = document.getElementById('progress-list');
  const rows = [];
  state.people.forEach(p => {
    if (state.progressDept && (p.department || '') !== state.progressDept) return;
    p.certs.filter(c => c.status === 'Booked' || c.status === 'Studying').forEach(c => {
      rows.push({ p, c });
    });
  });
  rows.sort((a, b) => (a.c.examDate || '9999').localeCompare(b.c.examDate || '9999'));

  if (rows.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">Nobody is booked or studying right now.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="card">
      <table class="w-full text-sm">
        <thead>
          <tr style="color: var(--muted); text-align: left;">
            <th class="py-2">Person</th>
            <th class="py-2">Cert</th>
            <th class="py-2">Vendor</th>
            <th class="py-2">Status</th>
            <th class="py-2">Exam / Target Date</th>
            <th class="py-2">Department</th>
            <th class="py-2">Office</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(({ p, c }) => {
            const d = daysUntil(c.examDate);
            const dateTxt = c.examDate
              ? `${fmtDate(c.examDate)}${d !== null && d >= 0 ? ` <span style="color: var(--muted);">(in ${d}d)</span>` : ''}${d !== null && d < 0 ? ` <span style="color:#991B1B;">(${-d}d ago)</span>` : ''}`
              : '<span style="color: var(--muted);">not set</span>';
            return `
              <tr style="border-top: 1px solid var(--border);">
                <td class="py-2 font-medium">${escapeHtml(p.name)}</td>
                <td class="py-2"><span class="cert-cell">${certBadge(c.name, c.vendor)}<span>${escapeHtml(c.name)}</span></span></td>
                <td class="py-2" style="color: var(--muted);">${escapeHtml(c.vendor || '')}</td>
                <td class="py-2"><span class="status-pill status-${c.status}">${c.status}</span></td>
                <td class="py-2">${dateTxt}</td>
                <td class="py-2">${escapeHtml(p.department || '—')}</td>
                <td class="py-2">${escapeHtml(p.office || '—')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderExpiring() {
  const box = document.getElementById('expiring-list');
  const rows = [];
  state.people.forEach(p => {
    if (state.expiringDept && (p.department || '') !== state.expiringDept) return;
    p.certs.forEach(c => {
      if (c.status !== 'Passed' || !c.expiryDate) return;
      const d = daysUntil(c.expiryDate);
      if (d === null) return;
      if (d <= 90) rows.push({ p, c, days: d });
    });
  });
  rows.sort((a, b) => a.days - b.days);

  if (rows.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">No certs expiring in the next 90 days.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="card">
      <table class="w-full text-sm">
        <thead>
          <tr style="color: var(--muted); text-align: left;">
            <th class="py-2">Person</th>
            <th class="py-2">Cert</th>
            <th class="py-2">Vendor</th>
            <th class="py-2">Expiry</th>
            <th class="py-2">Days</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(({ p, c, days }) => `
            <tr class="${days < 0 ? 'expired-row' : 'warn-row'}" style="border-top: 1px solid var(--border);">
              <td class="py-2 font-medium">${escapeHtml(p.name)}</td>
              <td class="py-2"><span class="cert-cell">${certBadge(c.name, c.vendor)}<span>${escapeHtml(c.name)}</span></span></td>
              <td class="py-2" style="color: var(--muted);">${escapeHtml(c.vendor || '')}</td>
              <td class="py-2">${fmtDate(c.expiryDate)}</td>
              <td class="py-2">${days < 0 ? `<span style="color:#991B1B;">expired ${-days}d ago</span>` : `${days}d`}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ---------- Skill gaps ----------
function recommendationsFor(p) {
  const paths = window.CONFIG.skillPaths || {};
  const baselines = window.CONFIG.departmentBaselines || {};
  const passed = new Set(p.certs.filter(c => c.status === 'Passed').map(c => c.name));
  const inFlight = new Set(p.certs.filter(c => c.status === 'Booked' || c.status === 'Studying').map(c => c.name));
  const recs = new Map(); // cert name → reason

  // Suggestions from certs they've passed
  passed.forEach(name => {
    (paths[name] || []).forEach(next => {
      if (passed.has(next) || inFlight.has(next)) return;
      if (!recs.has(next)) recs.set(next, `Next step after ${name}`);
    });
  });

  // Department baselines
  const baseline = baselines[p.department] || [];
  baseline.forEach(name => {
    if (passed.has(name) || inFlight.has(name)) return;
    if (!recs.has(name)) recs.set(name, `${p.department} baseline`);
  });

  return [...recs.entries()].map(([name, reason]) => ({
    name, reason, vendor: vendorOf(name) || ''
  }));
}

function renderSkills() {
  const box = document.getElementById('skills-list');
  if (!box) return;
  const rows = state.people
    .filter(p => !state.skillsDept || (p.department || '') === state.skillsDept)
    .map(p => ({ p, recs: recommendationsFor(p) }));

  if (rows.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">No people match the filter.</div>`;
    return;
  }

  // Group by department
  const groups = new Map();
  rows.forEach(r => {
    const key = r.p.department || 'Unassigned';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  });
  const order = [...(window.CONFIG.departments || [])];
  const sortedKeys = [
    ...order.filter(d => groups.has(d)),
    ...[...groups.keys()].filter(k => !order.includes(k) && k !== 'Unassigned').sort(),
    ...(groups.has('Unassigned') ? ['Unassigned'] : [])
  ];

  box.innerHTML = sortedKeys.map(dept => {
    const items = groups.get(dept);
    return `
      <section class="dept-group">
        <div class="dept-header">
          <h3>${escapeHtml(dept)}</h3>
          <span class="dept-count">${items.length} ${items.length === 1 ? 'person' : 'people'}</span>
        </div>
        <div class="space-y-3">
          ${items.map(({ p, recs }) => `
            <div class="card">
              <div class="text-lg font-semibold">${escapeHtml(p.name)}</div>
              <div class="text-sm" style="color: var(--muted);">
                ${escapeHtml(p.title || '—')} · ${p.certs.filter(c => c.status === 'Passed').length} passed
              </div>
              ${recs.length === 0
                ? '<div class="text-sm mt-2" style="color: var(--muted);">No recommendations — baseline met and no onward path configured.</div>'
                : `<table class="w-full text-sm mt-3">
                    <thead>
                      <tr style="color: var(--muted); text-align: left;">
                        <th class="py-1">Recommended cert</th>
                        <th class="py-1">Vendor</th>
                        <th class="py-1">Why</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recs.map(r => `
                        <tr style="border-top: 1px solid var(--border);">
                          <td class="py-2 font-medium"><span class="cert-cell">${certBadge(r.name, r.vendor)}<span>${escapeHtml(r.name)}</span></span></td>
                          <td class="py-2" style="color: var(--muted);">${escapeHtml(r.vendor)}</td>
                          <td class="py-2" style="color: var(--muted);">${escapeHtml(r.reason)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>`
              }
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }).join('');
}

// ---------- Person modal ----------
function openPerson(id) {
  id = id != null ? Number(id) : null;
  state.editingPersonId = id;
  const p = id ? state.people.find(x => x.id === id) : { name: '', title: '', office: '', department: '', manager: '', email: '', kpi: defaultKpi() };
  const kpi = p.kpi || defaultKpi();
  const managers = window.CONFIG.managers || [];
  const titles = window.CONFIG.titles || [];
  const offices = window.CONFIG.offices || [];
  const departments = window.CONFIG.departments || [];
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-lg font-semibold">${id ? 'Edit' : 'Add'} Person</h2>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        <div class="space-y-3">
          <div><label>Name</label><input class="input" id="p-name" value="${escapeAttr(p.name)}" placeholder="Full name"></div>
          <div><label>Department</label>
            <select class="select" id="p-department">
              <option value="">—</option>
              ${departments.map(d => `<option ${d === p.department ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
            </select>
          </div>
          <div><label>Title</label>
            <select class="select" id="p-title">
              <option value="">—</option>
              ${titles.map(t => `<option ${t === p.title ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div><label>Office</label>
            <select class="select" id="p-office">
              <option value="">—</option>
              ${offices.map(o => `<option ${o === p.office ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}
            </select>
          </div>
          <div><label>Manager</label>
            <select class="select" id="p-manager">
              <option value="">—</option>
              ${managers.map(m => `<option ${m === p.manager ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
            </select>
          </div>
          <div><label>Email (optional)</label><input class="input" id="p-email" value="${escapeAttr(p.email || '')}" placeholder="name@logicalis.com"></div>

          <div style="border-top: 1px solid var(--border); padding-top: 12px; margin-top: 8px;">
            <div class="text-sm font-medium mb-2">KPI</div>
            <div class="grid grid-cols-3 gap-2">
              <div><label>Target certs</label><input class="input" type="number" min="0" id="p-kpi-target" value="${kpi.target}"></div>
              <div><label>Cycle start</label><input class="input" type="date" id="p-kpi-start" value="${kpi.startDate}"></div>
              <div><label>Deadline</label><input class="input" type="date" id="p-kpi-deadline" value="${kpi.deadline}"></div>
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="px-4 py-2 rounded border" onclick="closeModal()">Cancel</button>
          <button class="px-4 py-2 rounded btn-accent" onclick="savePerson()">Save</button>
        </div>
      </div>
    </div>
  `;
}

function markInvalid(id, invalid) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('invalid', !!invalid);
}

async function savePerson() {
  const nameEl = document.getElementById('p-name');
  const emailEl = document.getElementById('p-email');
  const name = nameEl.value.trim();
  const email = emailEl.value.trim();
  let bad = false;
  markInvalid('p-name', !name);
  if (!name) bad = true;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    markInvalid('p-email', true); bad = true;
  } else {
    markInvalid('p-email', false);
  }
  if (bad) { toast('Check the highlighted fields.', 'error', 'Cannot save'); return; }

  const data = {
    name,
    department: document.getElementById('p-department').value,
    title: document.getElementById('p-title').value,
    office: document.getElementById('p-office').value,
    manager: document.getElementById('p-manager').value,
    email,
    kpi: {
      target: Math.max(0, +document.getElementById('p-kpi-target').value || 0),
      startDate: document.getElementById('p-kpi-start').value,
      deadline: document.getElementById('p-kpi-deadline').value
    }
  };
  const isEdit = !!state.editingPersonId;
  try {
    if (isEdit) {
      await api('api/people.php', { method: 'POST', body: { action: 'update_person', id: state.editingPersonId, ...data } });
    } else {
      await api('api/people.php', { method: 'POST', body: { action: 'create_person', ...data } });
    }
    closeModal();
    await reloadPeople();
    toast(`${name} ${isEdit ? 'updated' : 'added'}.`, 'ok', 'Saved');
  } catch (err) {
    toast(err.message, 'error', 'Save failed');
  }
}

async function deletePerson(id) {
  id = Number(id);
  const p = state.people.find(x => x.id === id);
  if (!p) return;
  if (!confirm(`Delete ${p.name}? This removes all their certs too.`)) return;
  try {
    await api('api/people.php', { method: 'POST', body: { action: 'delete_person', id } });
    await reloadPeople();
    toast(`${p.name} removed.`, 'warn', 'Deleted');
  } catch (err) {
    toast(err.message, 'error', 'Delete failed');
  }
}

// ---------- Cert modal ----------
function openCert(personId, certId) {
  personId = Number(personId);
  certId = certId != null && certId !== '' ? Number(certId) : null;
  state.editingCert = { personId, certId };
  const p = state.people.find(x => x.id === personId);
  if (!p) { toast('Person not found — refresh the page.', 'error'); return; }
  const c = certId ? p.certs.find(x => x.id === certId) : {
    name: '', vendor: '', status: 'Studying',
    passedDate: '', expiryDate: '', examDate: '', notes: '', price: ''
  };
  const catalog = window.CONFIG.certs || [];
  const statuses = window.CONFIG.statuses || [];
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-lg font-semibold">${certId ? 'Edit' : 'Add'} Cert — ${escapeHtml(p.name)}</h2>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        <div class="space-y-3">
          <div>
            <label>Cert</label>
            <select class="select" id="c-name" onchange="onCertNameChange()">
              <option value="">— Select —</option>
              ${catalog.map(x => `<option value="${escapeAttr(x.name)}" data-vendor="${escapeAttr(x.vendor)}" ${x.name === c.name ? 'selected' : ''}>${escapeHtml(x.name)} (${escapeHtml(x.vendor)})</option>`).join('')}
              <option value="__custom__">+ Custom…</option>
            </select>
          </div>
          <div id="c-custom-wrap" style="display:${c.name && !catalog.find(x => x.name === c.name) ? 'block' : 'none'};">
            <label>Custom cert name</label>
            <input class="input" id="c-custom-name" value="${escapeAttr(c.name || '')}">
            <label class="mt-2">Vendor</label>
            <select class="select" id="c-custom-vendor">
              ${(window.CONFIG.vendors || []).map(v => `<option ${v === c.vendor ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label>Status</label>
            <select class="select" id="c-status" onchange="onStatusChange()">
              ${statuses.map(s => `<option ${s === c.status ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div id="c-passed-wrap" style="display:${c.status === 'Passed' ? 'block' : 'none'};">
            <label>Passed date</label>
            <input class="input" type="date" id="c-passed" value="${c.passedDate || ''}">
            <label class="mt-2">Expiry date</label>
            <input class="input" type="date" id="c-expiry" value="${c.expiryDate || ''}">
          </div>
          <div id="c-exam-wrap" style="display:${c.status === 'Booked' || c.status === 'Studying' ? 'block' : 'none'};">
            <label>Exam / target date</label>
            <input class="input" type="date" id="c-exam" value="${c.examDate || ''}">
          </div>
          <div>
            <label>Price (optional)</label>
            <div class="price-row">
              <select class="select" id="c-currency" style="max-width: 130px;">
                ${(window.CONFIG.currencies || []).map(x => `
                  <option value="${escapeAttr(x.code)}" ${x.code === (c.currency || window.CONFIG.defaultCurrency || 'ZAR') ? 'selected' : ''}>${escapeHtml(x.code)}</option>
                `).join('')}
              </select>
              <input class="input" type="number" step="0.01" min="0" id="c-price" value="${escapeAttr(c.price != null ? String(c.price) : '')}" placeholder="0.00">
            </div>
          </div>
          <div>
            <label>Notes (optional)</label>
            <input class="input" id="c-notes" value="${escapeAttr(c.notes || '')}">
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="px-4 py-2 rounded border" onclick="closeModal()">Cancel</button>
          <button class="px-4 py-2 rounded btn-accent" onclick="saveCert()">Save</button>
        </div>
      </div>
    </div>
  `;
}

function onCertNameChange() {
  const sel = document.getElementById('c-name');
  const wrap = document.getElementById('c-custom-wrap');
  wrap.style.display = sel.value === '__custom__' ? 'block' : 'none';
}

function onStatusChange() {
  const s = document.getElementById('c-status').value;
  document.getElementById('c-passed-wrap').style.display = s === 'Passed' ? 'block' : 'none';
  document.getElementById('c-exam-wrap').style.display = (s === 'Booked' || s === 'Studying') ? 'block' : 'none';
}

async function saveCert() {
  const { personId, certId } = state.editingCert;
  const p = state.people.find(x => x.id === personId);
  if (!p) { toast('Person not found — refresh the page.', 'error'); return; }
  const sel = document.getElementById('c-name');
  let name, vendor;
  markInvalid('c-name', false);
  markInvalid('c-custom-name', false);
  if (sel.value === '__custom__') {
    name = document.getElementById('c-custom-name').value.trim();
    vendor = document.getElementById('c-custom-vendor').value;
    if (!name) { markInvalid('c-custom-name', true); toast('Custom cert name required.', 'error', 'Cannot save'); return; }
  } else if (sel.value) {
    name = sel.value;
    vendor = sel.options[sel.selectedIndex].dataset.vendor || '';
  } else {
    markInvalid('c-name', true); toast('Pick a cert from the list.', 'error', 'Cannot save'); return;
  }
  const status = document.getElementById('c-status').value;
  const passedDate = document.getElementById('c-passed')?.value || '';
  const examDate = document.getElementById('c-exam')?.value || '';
  if (status === 'Passed' && !passedDate) {
    toast('Add the date this cert was passed.', 'error', 'Cannot save');
    return;
  }
  const data = {
    name, vendor, status, passedDate, examDate,
    expiryDate: document.getElementById('c-expiry')?.value || '',
    notes: document.getElementById('c-notes').value.trim(),
    price: document.getElementById('c-price').value.trim(),
    currency: document.getElementById('c-currency').value || (window.CONFIG.defaultCurrency || 'ZAR')
  };
  const isEdit = !!certId;
  try {
    if (isEdit) {
      await api('api/people.php', { method: 'POST', body: { action: 'update_cert', id: certId, ...data } });
    } else {
      await api('api/people.php', { method: 'POST', body: { action: 'create_cert', person_id: personId, ...data } });
    }
    closeModal();
    await reloadPeople();
    toast(`${name} ${isEdit ? 'updated' : 'added'} for ${p.name}.`, 'ok', 'Saved');
  } catch (err) {
    toast(err.message, 'error', 'Save failed');
  }
}

async function deleteCert(personId, certId) {
  personId = Number(personId);
  certId = Number(certId);
  const p = state.people.find(x => x.id === personId);
  if (!p) return;
  const c = p.certs.find(x => x.id === certId);
  if (!confirm(`Remove ${c.name}?`)) return;
  try {
    await api('api/people.php', { method: 'POST', body: { action: 'delete_cert', id: certId } });
    await reloadPeople();
    toast(`${c.name} removed from ${p.name}.`, 'warn', 'Deleted');
  } catch (err) {
    toast(err.message, 'error', 'Delete failed');
  }
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
  state.editingPersonId = null;
  state.editingCert = null;
}

function showBadge(src, name) {
  const box = document.createElement('div');
  box.className = 'badge-viewer';
  box.innerHTML = `
    <div class="badge-viewer-backdrop"></div>
    <div class="badge-viewer-inner">
      <img src="${escapeAttr(src)}" alt="${escapeAttr(name)}" class="badge-viewer-img">
      <div class="badge-viewer-name">${escapeHtml(name)}</div>
      <button class="badge-viewer-close" aria-label="Close">×</button>
    </div>
  `;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector('.badge-viewer-backdrop').addEventListener('click', close);
  box.querySelector('.badge-viewer-close').addEventListener('click', close);
  document.addEventListener('keydown', function onEsc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
  });
}

// Delegated click: any cert-logo opens the viewer
document.addEventListener('click', e => {
  const img = e.target.closest('img.cert-logo');
  if (!img) return;
  e.preventDefault();
  e.stopPropagation();
  showBadge(img.src, img.alt || 'Certification badge');
});

// ---------- Export / Import ----------
function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportData() {
  downloadJson(`skillcentre-${today()}.json`, state.people);
  toast('JSON exported.', 'ok', 'Download started');
}

// ---------- Excel import ----------
// Header aliases — normalised key → list of accepted header spellings.
const HEADER_ALIASES = {
  name:       ['name', 'fullname', 'employee', 'employeename', 'engineer', 'person'],
  title:      ['title', 'role', 'jobtitle', 'position'],
  department: ['department', 'dept', 'team', 'practice', 'division', 'unit'],
  manager:    ['manager', 'linemanager', 'reportsto', 'supervisor', 'lead'],
  office:     ['office', 'location', 'branch', 'site'],
  email:      ['email', 'emailaddress', 'mail'],
  cert:       ['cert', 'certification', 'certname', 'exam', 'examname', 'course'],
  vendor:     ['vendor', 'provider', 'brand'],
  status:     ['status', 'state', 'progress'],
  passedDate: ['passed', 'passdate', 'datepassed', 'passeddate', 'completed', 'completeddate', 'dateachieved', 'achieved'],
  expiryDate: ['expiry', 'expires', 'expirydate', 'expirationdate', 'expiration', 'renewalby', 'valid until', 'validuntil'],
  examDate:   ['examdate', 'targetdate', 'scheduleddate', 'bookeddate', 'bookingdate', 'plannedexamdate', 'exampdate'],
  notes:      ['notes', 'comment', 'comments', 'remarks'],
  price:      ['price', 'cost', 'fee', 'examfee', 'amount'],
  currency:   ['currency', 'ccy', 'curr']
};

function normHeader(h) {
  return String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildColumnMap(headers) {
  const map = {}; // field → header string
  const norm = headers.map(normHeader);
  Object.entries(HEADER_ALIASES).forEach(([field, aliases]) => {
    for (const alias of aliases) {
      const i = norm.indexOf(alias);
      if (i !== -1) { map[field] = headers[i]; return; }
    }
  });
  return map;
}

function toISODate(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    // Excel serial date
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
  }
  const d = new Date(v);
  if (!isNaN(d)) return d.toISOString().slice(0, 10);
  return '';
}

function normaliseStatus(raw) {
  const statuses = window.CONFIG.statuses || [];
  if (!raw) return 'Studying';
  const s = String(raw).trim().toLowerCase();
  const hit = statuses.find(x => x.toLowerCase() === s);
  if (hit) return hit;
  // common synonyms
  if (/pass|complete|achiev/.test(s)) return 'Passed';
  if (/book|schedul/.test(s)) return 'Booked';
  if (/stud|prep|progress/.test(s)) return 'Studying';
  if (/fail/.test(s)) return 'Failed';
  if (/expir|laps/.test(s)) return 'Expired';
  return statuses[0] || 'Studying';
}

function importExcel(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    toast('Excel library failed to load. Check connection and refresh.', 'error');
    ev.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
      if (rows.length === 0) { toast('Sheet is empty.', 'warn'); return; }

      const headers = Object.keys(rows[0]);
      const cols = buildColumnMap(headers);

      if (!cols.name) {
        toast('Expected a Name/Full Name/Employee column. Found: ' + headers.join(', '), 'error', 'No name column');
        return;
      }

      // Group rows by person name
      const byName = new Map();
      let certRows = 0;
      rows.forEach(r => {
        const name = String(r[cols.name] || '').trim();
        if (!name) return;
        if (!byName.has(name)) {
          byName.set(name, {
            name,
            title:      cols.title      ? String(r[cols.title]      || '').trim() : '',
            department: cols.department ? String(r[cols.department] || '').trim() : '',
            manager:    cols.manager    ? String(r[cols.manager]    || '').trim() : '',
            office:     cols.office     ? String(r[cols.office]     || '').trim() : '',
            email:  cols.email  ? String(r[cols.email]  || '').trim() : '',
            certs: []
          });
        }
        const certName = cols.cert ? String(r[cols.cert] || '').trim() : '';
        if (certName) {
          const person = byName.get(name);
          const vendorFromSheet = cols.vendor ? String(r[cols.vendor] || '').trim() : '';
          person.certs.push({
            name: certName,
            vendor: vendorFromSheet || vendorOf(certName) || '',
            status: normaliseStatus(cols.status ? r[cols.status] : ''),
            passedDate: cols.passedDate ? toISODate(r[cols.passedDate]) : '',
            expiryDate: cols.expiryDate ? toISODate(r[cols.expiryDate]) : '',
            examDate:   cols.examDate   ? toISODate(r[cols.examDate])   : '',
            notes:      cols.notes      ? String(r[cols.notes] || '').trim() : '',
            price:      cols.price      ? String(r[cols.price] || '').trim() : '',
            currency:   cols.currency   ? String(r[cols.currency] || '').trim().toUpperCase() : ''
          });
          certRows++;
        }
      });

      const people = [...byName.values()].map(p => ({
        ...p,
        id: undefined,
        certs: p.certs.map(c => ({ ...c, id: undefined }))
      }));
      const mappedFields = Object.keys(cols).join(', ');
      const msg = `Detected columns: ${mappedFields}\n\nFound ${people.length} people and ${certRows} certs.\n\nReplace all current data with this on the server?`;
      if (!confirm(msg)) return;

      try {
        const res = await api('api/import.php', { method: 'POST', body: { people, replace: true } });
        await reloadPeople();
        toast(`${res.people} people, ${res.certs} certs imported.`, 'ok', 'Import complete');
      } catch (err) {
        toast(err.message, 'error', 'Import failed');
      }
    } catch (err) {
      console.error(err);
      toast(err.message, 'error', 'Excel import failed');
    }
  };
  reader.readAsArrayBuffer(file);
  ev.target.value = '';
}

function importData(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error('Expected an array of people');
      if (!confirm(`Import ${data.length} people? This replaces current data on the server.`)) return;
      const payload = data.map(p => ({
        ...p, id: undefined,
        certs: (p.certs || []).map(c => ({ ...c, id: undefined }))
      }));
      const res = await api('api/import.php', { method: 'POST', body: { people: payload, replace: true } });
      await reloadPeople();
      toast(`${res.people} people, ${res.certs} certs imported.`, 'ok', 'Import complete');
    } catch (err) {
      toast(err.message, 'error', 'JSON import failed');
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

// ---------- Escaping ----------
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

// ---------- Filters & chips ----------
function populateFilterSelects() {
  const depts = window.CONFIG.departments || [];
  const vendors = window.CONFIG.vendors || [];
  const statuses = window.CONFIG.statuses || [];
  const fillSelect = (id, items, placeholder, selected) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = `<option value="">${placeholder}</option>` +
      items.map(x => `<option value="${escapeAttr(x)}" ${x === selected ? 'selected' : ''}>${escapeHtml(x)}</option>`).join('');
  };
  fillSelect('filter-department',   depts,    'All departments', state.peopleFilters.department);
  fillSelect('filter-vendor',       vendors,  'All vendors',     state.peopleFilters.vendor);
  fillSelect('filter-status',       statuses, 'All statuses',    state.peopleFilters.status);
  fillSelect('progress-dept-filter',depts,    'All departments', state.progressDept);
  fillSelect('expiring-dept-filter',depts,    'All departments', state.expiringDept);
  fillSelect('skills-dept-filter',  depts,    'All departments', state.skillsDept);
  fillSelect('kpi-dept-filter',     depts,    'All departments', state.kpiFilters.department);
  fillSelect('roadmap-dept-filter', depts,    'All departments', state.roadmapFilters.department);
  fillSelect('roadmap-role-filter', window.CONFIG.titles || [], 'All target roles', state.roadmapFilters.role);
  const sortSel = document.getElementById('sort-by');
  if (sortSel) sortSel.value = state.peopleFilters.sortBy;
}

function renderChips() {
  const box = document.getElementById('active-chips');
  if (!box) return;
  const f = state.peopleFilters;
  const chips = [];
  if (f.department) chips.push({ key: 'department', label: 'Dept: ' + f.department });
  if (f.vendor)     chips.push({ key: 'vendor',     label: 'Vendor: ' + f.vendor });
  if (f.status)     chips.push({ key: 'status',     label: 'Status: ' + f.status });
  box.innerHTML = chips.map(c =>
    `<span class="chip">${escapeHtml(c.label)}<button onclick="clearFilter('${c.key}')">×</button></span>`
  ).join('');
}

function clearFilter(key) {
  state.peopleFilters[key] = '';
  populateFilterSelects();
  render();
}

function clearAllFilters() {
  state.peopleFilters = { department: '', vendor: '', status: '', sortBy: 'name' };
  document.getElementById('search-input').value = '';
  populateFilterSelects();
  render();
}

// ---------- Excel export ----------
function exportExcel() {
  if (typeof XLSX === 'undefined') { toast('Excel library not loaded. Check connection and refresh.', 'error'); return; }
  const rows = [];
  state.people.forEach(p => {
    if (p.certs.length === 0) {
      rows.push({
        Name: p.name, Department: p.department || '', Manager: p.manager || '', Title: p.title || '',
        Office: p.office || '', Email: p.email || '',
        Cert: '', Price: '', Currency: '', Vendor: '', Status: '',
        'Passed Date': '', 'Expiry Date': '', 'Exam Date': '', Notes: ''
      });
    } else {
      p.certs.forEach(c => {
        rows.push({
          Name: p.name, Department: p.department || '', Manager: p.manager || '', Title: p.title || '',
          Office: p.office || '', Email: p.email || '',
          Cert: c.name, Price: c.price || '', Currency: c.currency || '',
          Vendor: c.vendor || '', Status: c.status,
          'Passed Date': c.passedDate || '', 'Expiry Date': c.expiryDate || '',
          'Exam Date': c.examDate || '', Notes: c.notes || ''
        });
      });
    }
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    {wch:22},{wch:22},{wch:22},{wch:24},{wch:16},{wch:28},
    {wch:22},{wch:10},{wch:9},{wch:18},{wch:12},{wch:12},{wch:12},{wch:12},{wch:30}
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SkillCentre');
  XLSX.writeFile(wb, `skillcentre-${today()}.xlsx`);
  toast('Excel exported.', 'ok', 'Download started');
}

// ---------- Users ----------
async function renderUsers() {
  const box = document.getElementById('users-list');
  if (!box) return;
  try {
    const users = await api('api/users.php');
    if (!users.length) {
      box.innerHTML = '<div class="card text-center" style="color: var(--muted);">No users yet.</div>';
      return;
    }
    box.innerHTML = `
      <div class="card">
        <table class="w-full text-sm">
          <thead>
            <tr style="color: var(--muted); text-align: left;">
              <th class="py-2">Username</th>
              <th class="py-2">Created</th>
              <th class="py-2">Last login</th>
              <th class="py-2 text-right"></th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => `
              <tr style="border-top: 1px solid var(--border);">
                <td class="py-2 font-medium">
                  ${escapeHtml(u.username)}
                  ${u.self ? '<span class="text-xs" style="color: var(--muted);"> (you)</span>' : ''}
                </td>
                <td class="py-2">${escapeHtml(u.created_at || '—')}</td>
                <td class="py-2">${escapeHtml(u.last_login_at || '—')}</td>
                <td class="py-2 text-right">
                  <button class="text-xs px-2 py-1 rounded border" data-uid="${u.id}" data-uname="${escapeAttr(u.username)}" onclick="resetUserPassword(this.dataset.uid, this.dataset.uname)">Reset password</button>
                  ${u.self ? '' : `<button class="text-xs px-2 py-1 rounded border" style="color:#991B1B;" data-uid="${u.id}" data-uname="${escapeAttr(u.username)}" onclick="deleteUser(this.dataset.uid, this.dataset.uname)">Delete</button>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    box.innerHTML = `<div class="card" style="color:#991B1B;">Failed to load users: ${escapeHtml(err.message)}</div>`;
  }
}

function openUserModal() {
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-lg font-semibold">Add User</h2>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        <div class="space-y-3">
          <div><label>Username</label><input class="input" id="u-name" autocomplete="off" placeholder="At least 3 characters"></div>
          <div><label>Password</label><input class="input" type="password" id="u-pass" autocomplete="new-password" placeholder="At least 12 chars, mix of upper/lower/digit/symbol"></div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="px-4 py-2 rounded border" onclick="closeModal()">Cancel</button>
          <button class="px-4 py-2 rounded btn-accent" onclick="saveUser()">Create</button>
        </div>
      </div>
    </div>
  `;
}

async function saveUser() {
  const username = document.getElementById('u-name').value.trim();
  const password = document.getElementById('u-pass').value;
  if (username.length < 3) { toast('Username must be at least 3 characters.', 'error'); return; }
  const pwErr = checkPasswordPolicy(password);
  if (pwErr) { toast(pwErr, 'error'); return; }
  try {
    await api('api/users.php', { method: 'POST', body: { action: 'create_user', username, password } });
    closeModal();
    toast(`User ${username} created.`, 'ok', 'Saved');
    renderUsers();
  } catch (err) {
    const msg = err.message === 'username_exists' ? 'That username is taken.'
              : err.message === 'password_too_short' ? 'Password must be at least 12 characters.'
              : err.message === 'password_too_weak' ? 'Password must mix at least 3 of: upper, lower, digit, symbol.'
              : err.message;
    toast(msg, 'error', 'Cannot create');
  }
}

function checkPasswordPolicy(p) {
  if (p.length < 12) return 'Password must be at least 12 characters.';
  let classes = 0;
  if (/[a-z]/.test(p)) classes++;
  if (/[A-Z]/.test(p)) classes++;
  if (/[0-9]/.test(p)) classes++;
  if (/[^a-zA-Z0-9]/.test(p)) classes++;
  if (classes < 3) return 'Password must mix at least 3 of: upper, lower, digit, symbol.';
  return null;
}

async function deleteUser(id, username) {
  if (!confirm(`Delete user ${username}? They will not be able to sign in again.`)) return;
  try {
    await api('api/users.php', { method: 'POST', body: { action: 'delete_user', id } });
    toast(`User ${username} deleted.`, 'warn', 'Removed');
    renderUsers();
  } catch (err) {
    const msg = err.message === 'cannot_delete_self' ? "You can't delete your own account."
              : err.message === 'cannot_delete_last_user' ? "Can't delete the last remaining user."
              : err.message;
    toast(msg, 'error', 'Delete failed');
  }
}

async function resetUserPassword(id, username) {
  const pw = prompt(`New password for ${username}\n(min 12 chars, mix of upper/lower/digit/symbol):`);
  if (pw === null) return;
  const pwErr = checkPasswordPolicy(pw);
  if (pwErr) { toast(pwErr, 'error'); return; }
  try {
    await api('api/users.php', { method: 'POST', body: { action: 'reset_password', id, password: pw } });
    toast(`Password reset for ${username}.`, 'ok');
  } catch (err) {
    const msg = err.message === 'password_too_short' ? 'Password must be at least 12 characters.'
              : err.message === 'password_too_weak' ? 'Password must mix at least 3 of: upper, lower, digit, symbol.'
              : err.message;
    toast(msg, 'error', 'Reset failed');
  }
}

// ---------- Logs ----------
async function renderLogs() {
  const box = document.getElementById('logs-list');
  if (!box) return;
  const action = document.getElementById('logs-action-filter')?.value || '';
  const user   = document.getElementById('logs-user-filter')?.value.trim() || '';
  const qs = new URLSearchParams();
  if (action) qs.set('action', action);
  if (user)   qs.set('user', user);
  qs.set('limit', '500');
  try {
    const rows = await api('api/logs.php?' + qs.toString());
    if (!rows.length) {
      box.innerHTML = '<div class="card text-center" style="color: var(--muted);">No log entries match.</div>';
      return;
    }
    box.innerHTML = `
      <div class="card">
        <table class="w-full text-sm">
          <thead>
            <tr style="color: var(--muted); text-align: left;">
              <th class="py-2">When</th>
              <th class="py-2">User</th>
              <th class="py-2">Action</th>
              <th class="py-2">Entity</th>
              <th class="py-2">Detail</th>
              <th class="py-2">IP</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr style="border-top: 1px solid var(--border);">
                <td class="py-2" style="white-space: nowrap;">${escapeHtml(r.created_at || '')}</td>
                <td class="py-2">${escapeHtml(r.username || '—')}</td>
                <td class="py-2"><code style="font-size:12px;">${escapeHtml(r.action)}</code></td>
                <td class="py-2">${escapeHtml(r.entity || '')}${r.entity_id ? ' #' + r.entity_id : ''}</td>
                <td class="py-2">${escapeHtml(r.detail || '')}</td>
                <td class="py-2" style="color: var(--muted);">${escapeHtml(r.ip || '')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    box.innerHTML = `<div class="card" style="color:#991B1B;">Failed to load logs: ${escapeHtml(err.message)}</div>`;
  }
}

// ---------- Boot ----------
function switchTab(name) {
  state.activeTab = name;
  render();
  if (name === 'users')     renderUsers();
  if (name === 'logs')      renderLogs();
  if (name === 'roadmaps')  renderRoadmaps();
}

// ---------- Roadmaps ----------
const TIMELINE_LABELS = { '6m': '6 months', '12m': '12 months', '24m': '24 months' };
const TIMELINE_CAPS   = { '6m': 3, '12m': 6, '24m': 10 };

function generateRoadmapSteps(person, targetRole, timeline, vendorFocus) {
  const paths     = window.CONFIG.skillPaths || {};
  const baselines = window.CONFIG.departmentBaselines || {};
  const passed    = new Set(person.certs.filter(c => c.status === 'Passed').map(c => c.name));
  const inFlight  = new Set(person.certs.filter(c => c.status === 'Booked' || c.status === 'Studying').map(c => c.name));
  const steps = [];
  const seen = new Set();
  const push = (name, reason) => {
    if (!name || passed.has(name) || inFlight.has(name) || seen.has(name)) return;
    const vendor = vendorOf(name) || '';
    if (vendorFocus && vendor !== vendorFocus) return;
    seen.add(name);
    steps.push({ cert: name, vendor, reason });
  };

  // 1) Department baselines missing
  (baselines[person.department] || []).forEach(n => push(n, `${person.department} baseline`));

  // 2) Walk skill paths from what they already have
  const walk = (from, depth) => {
    if (depth > 3) return;
    (paths[from] || []).forEach(next => {
      push(next, `Next after ${from}`);
      walk(next, depth + 1);
    });
  };
  [...passed, ...inFlight].forEach(n => walk(n, 0));

  // 3) Baselines of the target role's department (if different)
  if (targetRole) {
    Object.entries(baselines).forEach(([dept, certs]) => {
      if (dept === person.department) return;
      certs.forEach(n => push(n, `Common for ${dept}`));
    });
  }

  const cap = TIMELINE_CAPS[timeline] || 6;
  return steps.slice(0, cap).map((s, i) => ({
    order: i + 1,
    ...s,
    estMonths: Math.max(1, Math.round(((parseInt(timeline) || 12) / Math.min(steps.length, cap))))
  }));
}

function roadmapBlockForProfile(p) {
  const r = roadmapFor(p.id);
  if (!r) {
    return `
      <div class="roadmap-block mt-3">
        <div class="roadmap-header">
          <h3>Career Roadmap</h3>
          <button class="text-sm btn-accent px-3 py-1 rounded" onclick="openRoadmapModal(${p.id})">+ Create roadmap</button>
        </div>
        <div class="text-sm" style="color: var(--muted);">No roadmap set yet. Create one to plot the next 6–24 months of certifications.</div>
      </div>`;
  }
  const steps = Array.isArray(r.steps) ? r.steps : [];
  const timelineLbl = TIMELINE_LABELS[r.target_timeline] || r.target_timeline || '—';
  return `
    <div class="roadmap-block mt-3">
      <div class="roadmap-header">
        <h3>Career Roadmap</h3>
        <div class="flex gap-2">
          <button class="text-sm px-3 py-1 rounded border" onclick="openRoadmapModal(${p.id})">Edit</button>
          <button class="text-sm px-3 py-1 rounded border" style="color:#991B1B;" onclick="deleteRoadmap(${p.id})">Clear</button>
        </div>
      </div>
      <div class="roadmap-meta">
        <span><strong>Target:</strong> ${escapeHtml(r.target_role || '—')}</span>
        <span><strong>Timeline:</strong> ${escapeHtml(timelineLbl)}</span>
        ${r.vendor_focus ? `<span><strong>Focus:</strong> ${escapeHtml(r.vendor_focus)}</span>` : ''}
      </div>
      ${steps.length === 0
        ? '<div class="text-sm" style="color: var(--muted);">No steps generated — click Edit to regenerate.</div>'
        : `<ol class="roadmap-steps">
            ${steps.map(s => `
              <li>
                <div class="step-num">${s.order}</div>
                <div class="step-body">
                  <div class="step-cert">${certBadge(s.cert, s.vendor)}<span>${escapeHtml(s.cert)}</span></div>
                  <div class="step-reason">${escapeHtml(s.reason || '')} · ~${s.estMonths || 1} mo</div>
                </div>
              </li>
            `).join('')}
          </ol>`}
      ${r.notes ? `<div class="roadmap-notes text-sm mt-2">${escapeHtml(r.notes)}</div>` : ''}
    </div>
  `;
}

function openRoadmapModal(personId) {
  personId = Number(personId);
  const p = state.people.find(x => x.id === personId);
  if (!p) return;
  const existing = roadmapFor(personId) || {};
  const titles = window.CONFIG.titles || [];
  const vendors = window.CONFIG.vendors || [];
  const opt = (v, cur) => `<option value="${escapeAttr(v)}" ${v === cur ? 'selected' : ''}>${escapeHtml(v)}</option>`;
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="flex justify-between items-start mb-4">
          <h2 class="text-lg font-semibold">Roadmap · ${escapeHtml(p.name)}</h2>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        <div class="grid gap-3">
          <label class="text-sm">Target role
            <select id="rm-role" class="select mt-1" onchange="previewRoadmap(${p.id})">
              <option value="">(none)</option>
              ${titles.map(t => opt(t, existing.target_role || '')).join('')}
            </select>
          </label>
          <label class="text-sm">Timeline
            <select id="rm-timeline" class="select mt-1" onchange="previewRoadmap(${p.id})">
              <option value="6m"  ${existing.target_timeline === '6m'  ? 'selected' : ''}>6 months</option>
              <option value="12m" ${(existing.target_timeline || '12m') === '12m' ? 'selected' : ''}>12 months</option>
              <option value="24m" ${existing.target_timeline === '24m' ? 'selected' : ''}>24 months</option>
            </select>
          </label>
          <label class="text-sm">Vendor focus (optional)
            <select id="rm-focus" class="select mt-1" onchange="previewRoadmap(${p.id})">
              <option value="">Any</option>
              ${vendors.map(v => opt(v, existing.vendor_focus || '')).join('')}
            </select>
          </label>
          <label class="text-sm">Notes
            <textarea id="rm-notes" class="input mt-1" rows="3" placeholder="Why this path, mentors, budget, etc.">${escapeHtml(existing.notes || '')}</textarea>
          </label>
          <div id="rm-preview" class="roadmap-preview"></div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="px-3 py-2 rounded border" onclick="previewRoadmap(${p.id})">Preview</button>
          <button class="px-3 py-2 rounded btn-accent" onclick="saveRoadmap(${p.id})">Save roadmap</button>
        </div>
      </div>
    </div>
  `;
  previewRoadmap(p.id);
}

function readRoadmapForm() {
  return {
    role:     document.getElementById('rm-role').value || null,
    timeline: document.getElementById('rm-timeline').value || '12m',
    focus:    document.getElementById('rm-focus').value || null,
    notes:    document.getElementById('rm-notes').value || null
  };
}

function previewRoadmap(personId) {
  const p = state.people.find(x => x.id === Number(personId));
  if (!p) return;
  const f = readRoadmapForm();
  const steps = generateRoadmapSteps(p, f.role, f.timeline, f.focus);
  const box = document.getElementById('rm-preview');
  if (!box) return;
  if (steps.length === 0) {
    box.innerHTML = `<div class="text-sm" style="color: var(--muted);">No next-step suggestions — this person may already hold the baseline certs or the vendor filter is too tight.</div>`;
    return;
  }
  box.innerHTML = `
    <div class="text-xs uppercase tracking-wide mb-2" style="color: var(--muted);">Preview (${steps.length} steps)</div>
    <ol class="roadmap-steps compact">
      ${steps.map(s => `
        <li>
          <div class="step-num">${s.order}</div>
          <div class="step-body">
            <div class="step-cert">${certBadge(s.cert, s.vendor)}<span>${escapeHtml(s.cert)}</span></div>
            <div class="step-reason">${escapeHtml(s.reason)} · ~${s.estMonths} mo</div>
          </div>
        </li>`).join('')}
    </ol>
  `;
}

async function saveRoadmap(personId) {
  personId = Number(personId);
  const p = state.people.find(x => x.id === personId);
  if (!p) return;
  const f = readRoadmapForm();
  const steps = generateRoadmapSteps(p, f.role, f.timeline, f.focus);
  try {
    await api('api/roadmap.php', {
      method: 'POST',
      body: {
        action: 'save',
        person_id: personId,
        target_role: f.role,
        target_timeline: f.timeline,
        vendor_focus: f.focus,
        notes: f.notes,
        steps
      }
    });
    closeModal();
    state.roadmaps = await api('api/roadmap.php').catch(() => state.roadmaps);
    toast('Roadmap saved', 'success');
    openPersonProfile(personId);
    renderRoadmaps();
  } catch (err) {
    toast(err.message, 'error', 'Save failed');
  }
}

async function deleteRoadmap(personId) {
  if (!confirm('Clear this roadmap?')) return;
  try {
    await api('api/roadmap.php', { method: 'POST', body: { action: 'delete', person_id: Number(personId) } });
    state.roadmaps = state.roadmaps.filter(r => Number(r.person_id) !== Number(personId));
    toast('Roadmap cleared', 'info');
    openPersonProfile(personId);
    renderRoadmaps();
  } catch (err) {
    toast(err.message, 'error', 'Delete failed');
  }
}

// ---------- Qualifications (academic) ----------
function qualificationsBlockForProfile(p) {
  const quals = p.qualifications || [];
  return `
    <div class="qual-block mt-3">
      <div class="qual-header">
        <h3>Academic Qualifications (${quals.length})</h3>
        <button class="text-sm btn-accent px-3 py-1 rounded" onclick="openQualificationModal(${p.id}, null)">+ Add qualification</button>
      </div>
      ${quals.length === 0
        ? '<div class="text-sm" style="color: var(--muted);">No qualifications on record.</div>'
        : `<table class="w-full text-sm qual-table">
            <thead>
              <tr style="color: var(--muted); text-align: left;">
                <th class="py-1">Qualification</th>
                <th class="py-1">Field</th>
                <th class="py-1">Institution</th>
                <th class="py-1">Year</th>
                <th class="py-1">Status</th>
                <th class="py-1"></th>
              </tr>
            </thead>
            <tbody>
              ${quals.map(q => `
                <tr style="border-top: 1px solid var(--border);">
                  <td class="py-1 font-medium">${escapeHtml(q.qualification)}${q.qualificationType ? `<div class="text-xs" style="color:var(--muted);">${escapeHtml(q.qualificationType)}</div>` : ''}</td>
                  <td class="py-1">${escapeHtml(q.fieldOfStudy || '—')}</td>
                  <td class="py-1">${escapeHtml(q.institution)}</td>
                  <td class="py-1">${q.yearCompleted || (q.yearStarted ? q.yearStarted + '–' : '—')}</td>
                  <td class="py-1"><span class="qual-status qual-${(q.status || '').toLowerCase().replace(/\s/g,'-')}">${escapeHtml(q.status || '—')}</span></td>
                  <td class="py-1 text-right">
                    <button class="text-xs px-2 py-1 rounded border" onclick="openQualificationModal(${p.id}, ${q.id})">Edit</button>
                    <button class="text-xs px-2 py-1 rounded border" style="color:#991B1B;" onclick="deleteQualification(${p.id}, ${q.id})">×</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>`}
    </div>
  `;
}

function openQualificationModal(personId, qualId) {
  personId = Number(personId);
  qualId   = qualId === null || qualId === undefined ? null : Number(qualId);
  const p = state.people.find(x => x.id === personId);
  if (!p) return;
  const existing = qualId ? (p.qualifications || []).find(q => q.id === qualId) : null;
  const unis   = window.CONFIG.universities || [];
  const types  = window.CONFIG.qualificationTypes || [];
  const fields = window.CONFIG.fieldsOfStudy || [];
  const opt = (v, cur) => `<option value="${escapeAttr(v)}" ${v === cur ? 'selected' : ''}>${escapeHtml(v)}</option>`;

  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="flex justify-between items-start mb-4">
          <h2 class="text-lg font-semibold">${qualId ? 'Edit' : 'Add'} qualification · ${escapeHtml(p.name)}</h2>
          <button onclick="closeModal()" class="text-xl" style="color: var(--muted);">×</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label class="text-sm md:col-span-2">Institution
            <select id="q-inst" class="select mt-1">
              <option value="">— select —</option>
              ${unis.map(u => opt(u, existing?.institution || '')).join('')}
            </select>
          </label>
          <label class="text-sm">Qualification type
            <select id="q-type" class="select mt-1">
              <option value="">— select —</option>
              ${types.map(t => opt(t, existing?.qualificationType || '')).join('')}
            </select>
          </label>
          <label class="text-sm">Qualification name
            <input id="q-name" class="input mt-1" placeholder="e.g. BSc Computer Science" value="${escapeAttr(existing?.qualification || '')}">
          </label>
          <label class="text-sm">Field of study
            <input id="q-field" class="input mt-1" list="q-field-list" placeholder="e.g. Computer Science" value="${escapeAttr(existing?.fieldOfStudy || '')}">
            <datalist id="q-field-list">
              ${fields.map(f => `<option value="${escapeAttr(f)}">`).join('')}
            </datalist>
          </label>
          <label class="text-sm">Status
            <select id="q-status" class="select mt-1">
              <option value="Completed" ${(existing?.status || 'Completed') === 'Completed' ? 'selected' : ''}>Completed</option>
              <option value="In Progress" ${existing?.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
              <option value="Discontinued" ${existing?.status === 'Discontinued' ? 'selected' : ''}>Discontinued</option>
            </select>
          </label>
          <label class="text-sm">Year started
            <input id="q-start" class="input mt-1" type="number" min="1950" max="2100" value="${existing?.yearStarted || ''}">
          </label>
          <label class="text-sm">Year completed
            <input id="q-end" class="input mt-1" type="number" min="1950" max="2100" value="${existing?.yearCompleted || ''}">
          </label>
          <label class="text-sm md:col-span-2">Notes
            <textarea id="q-notes" class="input mt-1" rows="2">${escapeHtml(existing?.notes || '')}</textarea>
          </label>
        </div>
        <div class="flex justify-between gap-2 mt-6">
          <div>
            ${qualId ? `<button class="px-3 py-2 rounded border" style="color:#991B1B;" onclick="deleteQualification(${p.id}, ${qualId})">Delete</button>` : ''}
          </div>
          <div class="flex gap-2">
            <button class="px-3 py-2 rounded border" onclick="closeModal()">Cancel</button>
            <button class="px-3 py-2 rounded btn-accent" onclick="saveQualification(${p.id}, ${qualId === null ? 'null' : qualId})">Save</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function saveQualification(personId, qualId) {
  personId = Number(personId);
  qualId   = qualId === null || qualId === undefined ? null : Number(qualId);
  const payload = {
    action:              qualId ? 'update' : 'create',
    person_id:           personId,
    institution:         document.getElementById('q-inst').value,
    qualification:       document.getElementById('q-name').value.trim(),
    field_of_study:      document.getElementById('q-field').value.trim(),
    qualification_type:  document.getElementById('q-type').value,
    year_started:        document.getElementById('q-start').value || 0,
    year_completed:      document.getElementById('q-end').value || 0,
    status:              document.getElementById('q-status').value,
    notes:               document.getElementById('q-notes').value.trim()
  };
  if (qualId) payload.id = qualId;
  if (!payload.institution || !payload.qualification) {
    toast('Institution and qualification name are required.', 'error');
    return;
  }
  try {
    await api('api/qualifications.php', { method: 'POST', body: payload });
    closeModal();
    toast('Qualification saved.', 'success');
    await reloadPeople();
    openPersonProfile(personId);
  } catch (err) {
    toast(err.message, 'error', 'Save failed');
  }
}

async function deleteQualification(personId, qualId) {
  if (!confirm('Remove this qualification?')) return;
  try {
    await api('api/qualifications.php', { method: 'POST', body: { action: 'delete', id: Number(qualId) } });
    toast('Qualification removed.', 'info');
    await reloadPeople();
    openPersonProfile(Number(personId));
  } catch (err) {
    toast(err.message, 'error', 'Delete failed');
  }
}

function renderRoadmaps() {
  const box = document.getElementById('roadmaps-list');
  if (!box) return;
  const f = state.roadmapFilters;
  const rows = state.roadmaps
    .filter(r => !f.department || (r.department || '') === f.department)
    .filter(r => !f.role       || (r.target_role || '') === f.role);

  if (state.roadmaps.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">No roadmaps yet. Open any person's profile and click "Create roadmap".</div>`;
    return;
  }
  if (rows.length === 0) {
    box.innerHTML = `<div class="card text-center" style="color: var(--muted);">No roadmaps match the filter.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="card">
      <table class="w-full text-sm">
        <thead>
          <tr style="color: var(--muted); text-align: left;">
            <th class="py-2">Person</th>
            <th class="py-2">Department</th>
            <th class="py-2">Target role</th>
            <th class="py-2">Timeline</th>
            <th class="py-2">Focus</th>
            <th class="py-2">Next step</th>
            <th class="py-2">Updated</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const steps = Array.isArray(r.steps) ? r.steps : [];
            const next = steps[0] ? steps[0].cert : '—';
            return `
              <tr style="border-top: 1px solid var(--border); cursor:pointer;" onclick="openPersonProfile(${r.person_id})">
                <td class="py-2 font-medium">${escapeHtml(r.person_name)}</td>
                <td class="py-2">${escapeHtml(r.department || '—')}</td>
                <td class="py-2">${escapeHtml(r.target_role || '—')}</td>
                <td class="py-2">${escapeHtml(TIMELINE_LABELS[r.target_timeline] || r.target_timeline || '—')}</td>
                <td class="py-2">${escapeHtml(r.vendor_focus || '—')}</td>
                <td class="py-2">${escapeHtml(next)}</td>
                <td class="py-2" style="color: var(--muted);">${fmtDate((r.updated_at || '').slice(0, 10))}</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

window.addEventListener('DOMContentLoaded', async () => {
  populateFilterSelects();
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });
  document.getElementById('search-input').addEventListener('input', renderPeople);
  document.getElementById('filter-department').addEventListener('change', e => { state.peopleFilters.department = e.target.value; render(); });
  document.getElementById('filter-vendor').addEventListener('change', e => { state.peopleFilters.vendor = e.target.value; render(); });
  document.getElementById('filter-status').addEventListener('change', e => { state.peopleFilters.status = e.target.value; render(); });
  document.getElementById('sort-by').addEventListener('change', e => { state.peopleFilters.sortBy = e.target.value; render(); });
  document.getElementById('clear-filters').addEventListener('click', clearAllFilters);
  document.getElementById('progress-dept-filter').addEventListener('change', e => { state.progressDept = e.target.value; render(); });
  document.getElementById('expiring-dept-filter').addEventListener('change', e => { state.expiringDept = e.target.value; render(); });
  document.getElementById('skills-dept-filter').addEventListener('change', e => { state.skillsDept = e.target.value; render(); });
  document.getElementById('kpi-dept-filter').addEventListener('change', e => { state.kpiFilters.department = e.target.value; render(); });
  document.getElementById('kpi-status-filter').addEventListener('change', e => { state.kpiFilters.status = e.target.value; render(); });
  document.getElementById('roadmap-dept-filter')?.addEventListener('change', e => { state.roadmapFilters.department = e.target.value; renderRoadmaps(); });
  document.getElementById('roadmap-role-filter')?.addEventListener('change', e => { state.roadmapFilters.role = e.target.value; renderRoadmaps(); });
  document.getElementById('add-person-btn').addEventListener('click', () => openPerson(null));
  document.getElementById('export-btn').addEventListener('click', exportData);
  document.getElementById('export-xlsx-btn').addEventListener('click', exportExcel);
  document.getElementById('print-btn').addEventListener('click', () => window.print());
  document.getElementById('import-input').addEventListener('change', importData);
  document.getElementById('import-excel-input').addEventListener('change', importExcel);
  const dataMenu = document.getElementById('data-menu');
  if (dataMenu) {
    const toggle = dataMenu.querySelector('.menu-toggle');
    toggle.addEventListener('click', e => {
      e.stopPropagation();
      const open = dataMenu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    dataMenu.querySelector('.menu-panel').addEventListener('click', () => {
      dataMenu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('click', e => {
      if (!dataMenu.contains(e.target)) {
        dataMenu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') dataMenu.classList.remove('open');
    });
  }

  document.getElementById('add-user-btn')?.addEventListener('click', openUserModal);
  document.getElementById('logs-refresh')?.addEventListener('click', renderLogs);
  document.getElementById('logs-action-filter')?.addEventListener('change', renderLogs);
  document.getElementById('logs-user-filter')?.addEventListener('input', () => {
    clearTimeout(window.__logsDebounce);
    window.__logsDebounce = setTimeout(renderLogs, 250);
  });
  render();
  try {
    await reloadPeople();
  } catch (err) {
    toast(err.message, 'error', 'Failed to load data');
  }
});
