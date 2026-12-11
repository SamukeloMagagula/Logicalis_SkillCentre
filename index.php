<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/helpers.php';
send_security_headers();
$user = require_login();
$csrf = csrf_token();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="<?= htmlspecialchars($csrf, ENT_QUOTES) ?>">
  <title>Logicalis SkillCentre</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css">
</head>
<body>

  <header>
    <div class="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
      <div class="brand">
        <img src="image.png" alt="Logicalis" class="brand-logo">
        <div>
          <div class="text-lg font-semibold">Logicalis SkillCentre</div>
          <div class="text-xs">Certifications & skill tracking</div>
        </div>
      </div>
      <div class="header-actions">
        <div class="menu" id="data-menu">
          <button class="menu-toggle" type="button" aria-haspopup="menu" aria-expanded="false">
            Data <span class="caret">▾</span>
          </button>
          <div class="menu-panel" role="menu">
            <button id="export-xlsx-btn" class="menu-item" role="menuitem">Export Excel</button>
            <button id="export-btn" class="menu-item" role="menuitem">Export JSON</button>
            <label class="menu-item" role="menuitem">
              Import Excel
              <input id="import-excel-input" type="file" accept=".xlsx,.xls,.csv" hidden>
            </label>
            <label class="menu-item" role="menuitem">
              Import JSON
              <input id="import-input" type="file" accept="application/json" hidden>
            </label>
            <button id="print-btn" class="menu-item" role="menuitem">Print</button>
          </div>
        </div>

        <button id="add-person-btn" class="btn-accent btn-primary">+ Add Person</button>

        <div class="user-chip">
          <span class="user-avatar"><?= htmlspecialchars(strtoupper(substr($user['username'], 0, 1)), ENT_QUOTES) ?></span>
          <span class="user-name"><?= htmlspecialchars($user['username'], ENT_QUOTES) ?></span>
        </div>
        <a href="logout.php" class="btn-signout">Sign out</a>
      </div>
    </div>
  </header>

  <section class="max-w-7xl mx-auto px-6 pt-6">
    <div class="grid grid-cols-2 md:grid-cols-6 gap-4">
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">People</div>
        <div class="text-3xl font-semibold mt-1" id="stat-people">0</div>
      </div>
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Total certs</div>
        <div class="text-3xl font-semibold mt-1" id="stat-certs">0</div>
      </div>
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Passed YTD</div>
        <div class="text-3xl font-semibold mt-1" style="color:#047857;" id="stat-passed-ytd">0</div>
      </div>
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Pass rate</div>
        <div class="text-3xl font-semibold mt-1" id="stat-pass-rate">0%</div>
      </div>
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">In progress</div>
        <div class="text-3xl font-semibold mt-1" style="color: var(--accent);" id="stat-progress">0</div>
      </div>
      <div class="card">
        <div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Expiring (90d)</div>
        <div class="text-3xl font-semibold mt-1" style="color: var(--accent);" id="stat-expiring">0</div>
      </div>
    </div>
  </section>

  <nav class="max-w-7xl mx-auto px-6 mt-6" style="border-bottom: 1px solid var(--border);">
    <div class="flex gap-2">
      <button class="tab-btn active" data-tab="overview">Overview</button>
      <button class="tab-btn" data-tab="people">People</button>
      <button class="tab-btn" data-tab="progress">In Progress</button>
      <button class="tab-btn" data-tab="expiring">Expiring Soon</button>
      <button class="tab-btn" data-tab="kpis">KPIs</button>
      <button class="tab-btn" data-tab="skills">Skill Gaps</button>
      <button class="tab-btn" data-tab="roadmaps">Roadmaps</button>
      <button class="tab-btn" data-tab="users">Users</button>
      <button class="tab-btn" data-tab="logs">Logs</button>
    </div>
  </nav>

  <main class="max-w-7xl mx-auto px-6 py-6">

    <section class="tab-panel" data-tab="overview">

      <!-- HERO BAND: three big primary KPIs -->
      <div class="hero-band">
        <div class="hero-tile hero-success">
          <div class="hero-label">Pass Rate</div>
          <div class="hero-value" id="hero-pass-rate">0%</div>
          <div class="hero-sub" id="hero-pass-rate-sub">0 passed · 0 attempts</div>
        </div>
        <div class="hero-tile hero-accent">
          <div class="hero-label">Passed Year-to-Date</div>
          <div class="hero-value" id="hero-passed-ytd">0</div>
          <div class="hero-sub" id="hero-passed-ytd-sub">across 0 people</div>
        </div>
        <div class="hero-tile hero-warn">
          <div class="hero-label">Expiring in 30 Days</div>
          <div class="hero-value" id="hero-expiring-30">0</div>
          <div class="hero-sub" id="hero-expiring-30-sub">0 in next 90 days</div>
        </div>
      </div>

      <!-- TRENDS -->
      <div class="chart-card mt-4">
        <h4>Passes per Month · Last 12 Months</h4>
        <div class="chart-wrap"><canvas id="chart-passes-trend"></canvas></div>
      </div>

      <!-- 2x2 MIX -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <div class="chart-card"><h4>Passes by Vendor</h4><div class="chart-wrap"><canvas id="chart-vendor"></canvas></div></div>
        <div class="chart-card"><h4>Passes by Department</h4><div class="chart-wrap"><canvas id="chart-department"></canvas></div></div>
        <div class="chart-card"><h4>Expiry Timeline · Next 12 Months</h4><div class="chart-wrap"><canvas id="chart-expiry"></canvas></div></div>
        <div class="chart-card"><h4>KPI Status</h4><div class="chart-wrap"><canvas id="chart-kpi"></canvas></div></div>
      </div>

      <!-- TALENT INSIGHTS -->
      <h3 class="section-heading">Talent Insights</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="chart-card"><h4>Qualifications by Institution</h4><div class="chart-wrap"><canvas id="chart-qualifications"></canvas></div></div>
        <div class="chart-card">
          <h4>Top Performers</h4>
          <div id="top-performers" class="text-sm"></div>
        </div>
      </div>

      <!-- ACTION NEEDED -->
      <div class="action-band mt-6" id="action-band"></div>

    </section>

    <section class="tab-panel" data-tab="people" style="display:none;">
      <div class="filter-bar">
        <input id="search-input" class="input" placeholder="Search by name or cert…" style="max-width: 320px;">
        <select class="select filter-select" id="filter-department"><option value="">All departments</option></select>
        <select class="select filter-select" id="filter-vendor"><option value="">All vendors</option></select>
        <select class="select filter-select" id="filter-status"><option value="">All statuses</option></select>
        <select class="select filter-select" id="sort-by">
          <option value="name">Sort: Name</option>
          <option value="certs">Sort: # of certs</option>
          <option value="recent">Sort: Most-recent exam</option>
        </select>
        <button id="clear-filters" class="text-sm px-3 py-2 rounded border">Clear</button>
      </div>
      <div id="active-chips" class="chips"></div>
      <div id="people-list" class="space-y-4"></div>
    </section>

    <section class="tab-panel" data-tab="skills" style="display:none;">
      <div class="filter-bar">
        <select class="select filter-select" id="skills-dept-filter"><option value="">All departments</option></select>
      </div>
      <div id="skills-list"></div>
    </section>

    <section class="tab-panel" data-tab="progress" style="display:none;">
      <div class="filter-bar">
        <select class="select filter-select" id="progress-dept-filter"><option value="">All departments</option></select>
      </div>
      <div id="progress-list"></div>
    </section>

    <section class="tab-panel" data-tab="kpis" style="display:none;">
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div class="card"><div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Achieved</div><div class="text-3xl font-semibold mt-1" id="kpi-stat-achieved">0</div></div>
        <div class="card"><div class="text-xs uppercase tracking-wide" style="color: var(--muted);">On Track</div><div class="text-3xl font-semibold mt-1" id="kpi-stat-ontrack">0</div></div>
        <div class="card"><div class="text-xs uppercase tracking-wide" style="color: var(--muted);">At Risk</div><div class="text-3xl font-semibold mt-1" style="color: var(--accent);" id="kpi-stat-risk">0</div></div>
        <div class="card"><div class="text-xs uppercase tracking-wide" style="color: var(--muted);">Missed</div><div class="text-3xl font-semibold mt-1" style="color: var(--accent);" id="kpi-stat-missed">0</div></div>
      </div>
      <div class="filter-bar">
        <select class="select filter-select" id="kpi-dept-filter"><option value="">All departments</option></select>
        <select class="select filter-select" id="kpi-status-filter">
          <option value="">All statuses</option>
          <option value="Achieved">Achieved</option>
          <option value="On Track">On Track</option>
          <option value="At Risk">At Risk</option>
          <option value="Missed">Missed</option>
        </select>
      </div>
      <div id="kpi-list" class="space-y-4"></div>
    </section>

    <section class="tab-panel" data-tab="expiring" style="display:none;">
      <div class="filter-bar">
        <select class="select filter-select" id="expiring-dept-filter"><option value="">All departments</option></select>
      </div>
      <div id="expiring-list"></div>
    </section>

    <section class="tab-panel" data-tab="roadmaps" style="display:none;">
      <div class="filter-bar">
        <select class="select filter-select" id="roadmap-dept-filter"><option value="">All departments</option></select>
        <select class="select filter-select" id="roadmap-role-filter"><option value="">All target roles</option></select>
      </div>
      <div id="roadmaps-list"></div>
    </section>

    <section class="tab-panel" data-tab="users" style="display:none;">
      <div class="flex justify-between items-center mb-3">
        <div class="text-sm" style="color: var(--muted);">Admins who can sign in to SkillCentre.</div>
        <button id="add-user-btn" class="text-sm btn-accent px-3 py-2 rounded font-medium">+ Add User</button>
      </div>
      <div id="users-list"></div>
    </section>

    <section class="tab-panel" data-tab="logs" style="display:none;">
      <div class="filter-bar">
        <select class="select filter-select" id="logs-action-filter">
          <option value="">All actions</option>
          <option value="login">login</option>
          <option value="login_failed">login_failed</option>
          <option value="login_locked_out">login_locked_out</option>
          <option value="logout">logout</option>
          <option value="person_create">person_create</option>
          <option value="person_update">person_update</option>
          <option value="person_delete">person_delete</option>
          <option value="cert_create">cert_create</option>
          <option value="cert_update">cert_update</option>
          <option value="cert_delete">cert_delete</option>
          <option value="import">import</option>
          <option value="user_create">user_create</option>
          <option value="user_delete">user_delete</option>
          <option value="user_password_reset">user_password_reset</option>
          <option value="roadmap_save">roadmap_save</option>
          <option value="roadmap_delete">roadmap_delete</option>
          <option value="qualification_create">qualification_create</option>
          <option value="qualification_update">qualification_update</option>
          <option value="qualification_delete">qualification_delete</option>
        </select>
        <input id="logs-user-filter" class="input" placeholder="Filter by username" style="max-width: 220px;">
        <button id="logs-refresh" class="text-sm px-3 py-2 rounded border">Refresh</button>
      </div>
      <div id="logs-list"></div>
    </section>

  </main>

  <div id="modal-root"></div>
  <div id="toast-root"></div>

  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
  <script src="config.js"></script>
  <script src="js/utils.js"></script>
  <script src="app.js"></script>
</body>
</html>
