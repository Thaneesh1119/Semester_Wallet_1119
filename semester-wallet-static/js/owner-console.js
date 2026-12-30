/* ============================================================
   SEMESTER WALLET 2.0 — OWNER CONSOLE PORTAL
   Clean, organized, read-only by default (VIEW MODE).
   Edit controls appear ONLY after deliberately clicking
   "Enter Edit Mode". Individual modals open ONLY on explicit
   Edit button clicks. Zero forbidden theme/academic controls.
   ============================================================ */

(function () {
  'use strict';

  let activeSection = 'dashboard';
  let activeRange = '30d';
  let lastHealthReport = null;
  let testDevice = 'desktop';

  const SECTION_TITLES = {
    dashboard: 'Owner Dashboard',
    analytics: 'Usage Analytics',
    health: 'Website Health Centre',
    notifications: 'Owner Notifications',
    edit_website: 'Edit Website Content',
    features: 'Feature Manager',
    announcements: 'Smart Announcements',
    owner_uploads: 'Owner Official Content',
    testing: 'Private Testing Mode',
    users: 'User Accounts',
    reports: 'Resource Reports & Moderation',
    missing: 'Missing Resources Detector',
    feedback: 'Feedback & Support Centre',
    voting: 'Feature Voting & Roadmap',
    ai_service: 'AI Service Management',
    storage: 'Storage & Resource Limits',
    maintenance: 'Maintenance Mode',
    emergency: 'Emergency Control Centre',
    audit: 'Change History & Audit Logs',
    backups: 'Backups & Time Machine',
    recycle: 'Owner Recycle Bin',
    security: 'Account Security'
  };

  const NAV_GROUPS = [
    { id: 'overview', label: 'Overview', items: [
      ['dashboard', 'Dashboard'],
      ['analytics', 'Usage Analytics'],
      ['health', 'Website Health'],
      ['notifications', 'Notifications']
    ]},
    { id: 'website', label: 'Website Management', items: [
      ['edit_website', 'Edit Website'],
      ['features', 'Feature Manager'],
      ['announcements', 'Announcements'],
      ['owner_uploads', 'Owner Uploads'],
      ['testing', 'Testing Mode']
    ]},
    { id: 'community', label: 'Community Management', items: [
      ['users', 'Users'],
      ['reports', 'Resource Reports'],
      ['missing', 'Missing Resources'],
      ['feedback', 'Feedback'],
      ['voting', 'Feature Voting']
    ]},
    { id: 'system', label: 'System Management', items: [
      ['ai_service', 'AI Service'],
      ['storage', 'Storage'],
      ['maintenance', 'Maintenance Mode'],
      ['emergency', 'Emergency Controls']
    ]},
    { id: 'security', label: 'Security & Recovery', items: [
      ['audit', 'Change History'],
      ['backups', 'Backups & Time Machine'],
      ['recycle', 'Recycle Bin'],
      ['security', 'Account Security']
    ]}
  ];

  function isEdit() {
    return window.SW_Owner.getMode() === 'OWNER_EDIT';
  }

  function esc(v) {
    return window.SW.esc(v);
  }

  function ensureEditWarning() {
    if (!isEdit()) {
      window.SW.toast('Switch to Edit Mode first to make changes.', 'warn');
      return false;
    }
    return true;
  }

  function openPreviewDiffModal(onPublished) {
    const diff = window.SW_Owner.computeDraftDiff();
    if (!diff.length) {
      window.SW.toast('No unpublished draft changes to preview.', 'warn');
      return;
    }
    window.SW.openModal('Preview & Publish Proposed Changes',
      '<p class="field-hint" style="margin-bottom:14px;">Review every change below. An automatic Time Machine backup is saved before publishing. Personal student documents and academic records are never touched.</p>' +
      '<div class="item-list" style="max-height:360px;overflow-y:auto;margin-bottom:14px;">' +
        diff.map((c) =>
          '<div class="cms-row" style="flex-direction:column;gap:6px;">' +
            '<span class="cms-row-label">' + esc(c.label) + '</span>' +
            '<div class="cms-diff-old">' + esc(c.oldVal || '(empty)') + '</div>' +
            '<div class="cms-diff-new">' + esc(c.newVal || '(empty)') + '</div>' +
          '</div>'
        ).join('') +
      '</div>' +
      '<div class="field"><label for="pubNoteIn">Change Description (for Time Machine &amp; Audit Log)</label><input id="pubNoteIn" class="input" placeholder="e.g., Updated homepage welcome message"></div>' +
      '<div class="modal-footer">' +
        '<button type="button" class="btn btn-outline" id="pubCancelBtn">Keep as Draft</button>' +
        '<button type="button" class="btn btn-danger" id="pubConfirmBtn">Confirm &amp; Publish Changes</button>' +
      '</div>',
      {
        large: true,
        onMount: (root, close) => {
          root.querySelector('#pubCancelBtn').onclick = close;
          const pubBtn = root.querySelector('#pubConfirmBtn');
          pubBtn.onclick = () => {
            pubBtn.disabled = true; // Prevent accidental double-click publishing
            const note = root.querySelector('#pubNoteIn').value.trim();
            const res = window.SW_Owner.publishDraft(note);
            if (!res.ok) {
              pubBtn.disabled = false;
              window.SW.toast(res.error || 'Could not publish changes.', 'danger');
              return;
            }
            window.SW.toast('Published ' + res.count + ' change(s) as version ' + res.version + '!', 'ok');
            close();
            if (onPublished) onPublished();
          };
        }
      }
    );
  }

  /* ---- 1. Real Non-Destructive Website Health Checks ---- */
  async function runHealthCheck() {
    const checks = [];
    const now = new Date().toISOString();

    // Stylesheets loaded
    const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).filter((l) => !l.href.includes('fonts.googleapis'));
    const loadedSheets = sheets.filter((l) => l.sheet !== null);
    checks.push({
      name: 'Local CSS Stylesheets',
      feature: 'Core Styling',
      status: loadedSheets.length === sheets.length ? 'green' : 'red',
      detail: loadedSheets.length + '/' + sheets.length + ' stylesheets loaded cleanly.',
      cause: loadedSheets.length < sheets.length ? 'A stylesheet path may be missing or blocked.' : 'None',
      solution: loadedSheets.length < sheets.length ? 'Verify relative CSS paths inside index.html.' : 'No action needed.'
    });

    // Scripts loaded
    const expectedGlobals = ['SW', 'SW_Nav', 'SW_Auth', 'SW_Dashboard', 'SW_Wallet', 'SW_Attendance', 'SW_Calculator', 'SW_Library', 'SW_Assignments', 'SW_Calendar', 'SW_AI', 'SW_Owner', 'SW_OwnerConsole'];
    const missingGlobals = expectedGlobals.filter((g) => !window[g]);
    checks.push({
      name: 'JavaScript Modules',
      feature: 'Application Runtime',
      status: missingGlobals.length === 0 ? 'green' : 'red',
      detail: (expectedGlobals.length - missingGlobals.length) + '/' + expectedGlobals.length + ' modules initialized.',
      cause: missingGlobals.length ? 'Missing global: ' + missingGlobals.join(', ') : 'None',
      solution: missingGlobals.length ? 'Check script tags in index.html.' : 'No action needed.'
    });

    // Images & SVG health
    const brokenImgs = Array.from(document.querySelectorAll('img')).filter((img) => !img.hidden && img.complete && img.naturalWidth === 0 && !img.src.includes('glove-artwork.png'));
    checks.push({
      name: 'Images & SVG Assets',
      feature: 'Visual Media',
      status: brokenImgs.length === 0 ? 'green' : 'orange',
      detail: brokenImgs.length === 0 ? 'All active images loaded with valid dimensions.' : brokenImgs.length + ' image(s) failed to load.',
      cause: brokenImgs.length ? 'Broken relative path.' : 'None',
      solution: brokenImgs.length ? 'Verify asset files inside assets/.' : 'No action needed.'
    });

    // LocalStorage & IndexedDB
    let lsOk = false;
    try { localStorage.setItem('__sw_hc', '1'); localStorage.removeItem('__sw_hc'); lsOk = true; } catch (_) {}
    checks.push({
      name: 'Browser LocalStorage',
      feature: 'Local Persistence',
      status: lsOk ? 'green' : 'red',
      detail: lsOk ? 'Read/write accessible.' : 'Blocked by browser policy.',
      cause: lsOk ? 'None' : 'Private browsing or disabled storage.',
      solution: lsOk ? 'Continue exporting regular JSON backups.' : 'Allow local site storage in browser settings.'
    });

    let idbStatus = 'grey', idbDetail = 'Not checked';
    try {
      const st = await window.SW.getStorageStats();
      idbStatus = 'green';
      idbDetail = st.filesCount + ' file(s) stored (' + window.SW.formatBytes(st.indexedDBBytes) + ').';
    } catch (_) {
      idbStatus = 'orange';
      idbDetail = 'IndexedDB restricted in this context.';
    }
    checks.push({ name: 'IndexedDB File Vault', feature: 'Uploads & Downloads', status: idbStatus, detail: idbDetail, cause: 'None', solution: 'Back up critical files regularly.' });

    // Backend Connectivity
    const cc = window.SW.data.cloudConfig || {};
    checks.push({
      name: 'Supabase Backend Connectivity',
      feature: 'Cloud Auth & Sync',
      status: cc.supabaseUrl ? (window.SW_Owner.isVerifiedBackend() ? 'green' : 'orange') : 'grey',
      detail: cc.supabaseUrl ? (window.SW_Owner.isVerifiedBackend() ? 'Verified owner session active.' : 'URL set; sign in with backend Owner account to verify.') : 'Not configured (running locally).',
      cause: cc.supabaseUrl ? 'None' : 'Optional cloud credentials not added.',
      solution: 'Follow supabase/OWNER_SETUP.md to connect real multi-user backend.'
    });

    // AI Service Status
    checks.push({
      name: 'Semester AI Backend',
      feature: 'AI Service',
      status: cc.aiEndpointUrl ? (window.SW_Owner.store.aiSettings.enabled ? 'orange' : 'grey') : 'grey',
      detail: cc.aiEndpointUrl ? 'Endpoint configured (live ping requires server CORS).' : 'Not configured — no remote AI proxy URL.',
      cause: 'None',
      solution: 'Configure HTTPS Gemini proxy URL in Settings.'
    });

    // Recorded Runtime Errors
    const errs = window.SW_Owner.getHealthErrors();
    checks.push({
      name: 'Runtime Browser Errors',
      feature: 'Stability',
      status: errs.length === 0 ? 'green' : 'orange',
      detail: errs.length === 0 ? 'Zero captured JS runtime errors.' : errs.length + ' unique error(s) logged.',
      cause: errs.length ? errs[0].message : 'None',
      solution: errs.length ? 'Inspect error log below and recheck after fix.' : 'No action needed.'
    });

    // Performance timing
    let loadDetail = 'Unavailable';
    let loadStatus = 'grey';
    try {
      const nav = performance.getEntriesByType('navigation')[0];
      if (nav && nav.domContentLoadedEventEnd > 0) {
        const ms = Math.round(nav.domContentLoadedEventEnd);
        loadDetail = 'DOM ready in ' + ms + ' ms.';
        loadStatus = ms < 1500 ? 'green' : (ms < 3500 ? 'orange' : 'red');
      }
    } catch (_) {}
    checks.push({ name: 'Page Load Performance', feature: 'Speed', status: loadStatus, detail: loadDetail, cause: 'None', solution: 'Keep assets lightweight.' });

    lastHealthReport = { ts: now, checks: checks };
    return lastHealthReport;
  }

  function drawOwnerBarChart(canvas, entries, label) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.parentElement.clientWidth || 440;
    const h = canvas.height = 200;
    ctx.clearRect(0, 0, w, h);
    if (!entries.length) {
      ctx.fillStyle = '#845458';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No recorded ' + (label || 'activity') + ' yet.', w / 2, h / 2);
      return;
    }
    const maxV = Math.max(1, ...entries.map((e) => e[1]));
    const bw = Math.max(18, Math.min(48, (w - 64) / entries.length - 8));
    entries.forEach(([k, v], i) => {
      const bh = (v / maxV) * (h - 54);
      const x = 32 + i * (bw + 8);
      const y = h - 28 - bh;
      ctx.fillStyle = '#790B13';
      ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = '#45060D';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(v), x + bw / 2, y - 5);
      ctx.fillText(String(k).slice(0, 9), x + bw / 2, h - 10);
    });
  }

  /* ---- Render Owner Console Section Content ---- */
  function renderSection(mount) {
    const o = window.SW_Owner;
    const st = o.store;
    const d = window.SW.data;
    const editing = isEdit();
    const draftDiff = o.computeDraftDiff();
    const analytics = o.getAnalytics();

    if (activeSection === 'dashboard') {
      const accounts = window.SW.safeGet(window.SW.config.accountsKey, []);
      const sharedCount = (d.resources || []).filter((r) => r.visibility === 'shared' || r.scope === 'library').length;
      const pendingReqs = (d.requests || []).filter((r) => !r.fulfilled).length;
      const openReports = (st.reports || []).filter((r) => r.status === 'open').length;
      const openFb = (st.feedback || []).filter((f) => f.status !== 'Resolved' && f.status !== 'Closed').length;
      const logs = o.getAuditLogs().slice(0, 6);
      const backendOk = o.isVerifiedBackend();

      mount.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">' +
          '<div><h2 style="font-family:var(--font-serif);font-size:24px;color:#45060D;">Website Overview</h2><p class="field-hint">Real stored metrics only. Connect Supabase backend for live multi-student aggregates.</p></div>' +
          '<select id="ownerRangeSel" class="select" style="width:auto;">' +
            [['today','Today'],['7d','Last 7 Days'],['30d','Last 30 Days'],['6m','Last 6 Months'],['1y','Last Year'],['custom','Custom Range']].map(([k, l]) => '<option value="' + k + '" ' + (activeRange === k ? 'selected' : '') + '>' + l + '</option>').join('') +
          '</select>' +
        '</div>' +
        '<div class="grid-4" style="margin-bottom:18px;">' +
          '<div class="owner-card"><div class="kpi-label">Registered Students</div><div class="kpi-value">' + accounts.length + '</div><div class="kpi-meta">' + (backendOk ? 'Backend verified' : 'Local browser accounts') + '</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Shared Resources</div><div class="kpi-value">' + sharedCount + '</div><div class="kpi-meta">' + (d.downloadsCount || 0) + ' total downloads</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Pending Requests</div><div class="kpi-value">' + pendingReqs + '</div><div class="kpi-meta">Out of ' + (d.requests || []).length + ' total</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Reports &amp; Feedback</div><div class="kpi-value">' + (openReports + openFb) + '</div><div class="kpi-meta">' + openReports + ' reports • ' + openFb + ' tickets</div></div>' +
        '</div>' +
        '<div class="grid-3" style="margin-bottom:18px;">' +
          '<div class="owner-card"><div class="kpi-label">Backend Connectivity</div><div style="margin-top:8px;"><span class="health-badge ' + (backendOk ? 'green' : 'grey') + '"><span class="health-dot health-' + (backendOk ? 'green' : 'grey') + '"></span>' + (backendOk ? 'Connected' : 'Not Configured') + '</span></div><div class="field-hint" style="margin-top:6px;">Uptime monitoring requires hosted backend.</div></div>' +
          '<div class="owner-card"><div class="kpi-label">AI Service Status</div><div style="margin-top:8px;"><span class="health-badge ' + (d.cloudConfig.aiEndpointUrl ? (st.aiSettings.enabled ? 'green' : 'orange') : 'grey') + '"><span class="health-dot health-' + (d.cloudConfig.aiEndpointUrl ? (st.aiSettings.enabled ? 'green' : 'orange') : 'grey') + '"></span>' + (d.cloudConfig.aiEndpointUrl ? (st.aiSettings.enabled ? 'Configured' : 'Paused') : 'Offline') + '</span></div></div>' +
          '<div class="owner-card"><div class="kpi-label">Unpublished Drafts</div><div class="kpi-value">' + draftDiff.length + '</div><div class="kpi-meta">Published config v' + st.version + '</div></div>' +
        '</div>' +
        '<div class="grid-asymmetric">' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Most Visited Pages (Aggregate)</h3></div><div class="chart-box" style="height:200px;"><canvas id="ownerDashChart"></canvas></div></div>' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Recent Admin Activity</h3></div>' +
            (logs.length ? '<div class="item-list">' + logs.map((l) => '<div class="item-row" style="padding:8px 10px;"><div class="item-row-main"><strong style="font-size:13px;">' + esc(l.actionType) + '</strong><span>' + esc(l.section) + ' • ' + window.SW.formatDate(l.ts) + '</span></div></div>').join('') + '</div>' : '<p class="field-hint">No administrative actions recorded yet.</p>') +
          '</div>' +
        '</div>';
      mount.querySelector('#ownerRangeSel').onchange = (e) => { activeRange = e.target.value; renderSection(mount); };
      setTimeout(() => drawOwnerBarChart(mount.querySelector('#ownerDashChart'), Object.entries(analytics.pageViews).sort((a, b) => b[1] - a[1]).slice(0, 7), 'page views'), 20);
      return;
    }

    if (activeSection === 'analytics') {
      const topPages = Object.entries(analytics.pageViews).sort((a, b) => b[1] - a[1]);
      const topFeat = Object.entries(analytics.featureUses).sort((a, b) => b[1] - a[1]);
      const hours = Object.entries(analytics.hourHits).sort((a, b) => a[0].localeCompare(b[0]));
      const reqFulfill = (d.requests || []).length ? Math.round(((d.requests || []).filter((r) => r.fulfilled).length / d.requests.length) * 100) + '%' : '—';

      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>Privacy-Focused Usage Intelligence</h3><span class="badge">Aggregated Only</span></div>' +
          '<p class="field-hint">Individual browsing histories, private searches, private documents, and AI conversations are never collected or displayed.</p>' +
        '</div>' +
        '<div class="grid-4" style="margin-bottom:16px;">' +
          '<div class="owner-card"><div class="kpi-label">Upload Success</div><div class="kpi-value">' + (analytics.uploadOk || 0) + '</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Upload Failures</div><div class="kpi-value">' + (analytics.uploadFail || 0) + '</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Request Fulfilment</div><div class="kpi-value">' + reqFulfill + '</div></div>' +
          '<div class="owner-card"><div class="kpi-label">Days Active</div><div class="kpi-value">' + Object.keys(analytics.dailyActive || {}).length + '</div></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Page Visit Distribution</h3></div><div class="chart-box" style="height:200px;"><canvas id="anPagesChart"></canvas></div></div>' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Peak Usage Hours</h3></div><div class="chart-box" style="height:200px;"><canvas id="anHoursChart"></canvas></div></div>' +
        '</div>' +
        '<div class="owner-card" style="margin-top:16px;"><div class="owner-card-head"><h3>Feature Usage Ranking</h3></div>' +
          (topFeat.length ? '<div class="item-list">' + topFeat.slice(0, 10).map(([k, v]) => '<div class="item-row" style="padding:8px 12px;"><strong>' + esc(k) + '</strong><span class="badge">' + v + ' visits</span></div>').join('') + '</div>' : '<p class="field-hint">No aggregated feature usage yet.</p>') +
        '</div>';
      setTimeout(() => {
        drawOwnerBarChart(mount.querySelector('#anPagesChart'), topPages.slice(0, 7), 'page visits');
        drawOwnerBarChart(mount.querySelector('#anHoursChart'), hours.map(([h, c]) => [h + 'h', c]), 'hourly hits');
      }, 20);
      return;
    }

    if (activeSection === 'health') {
      const errs = o.getHealthErrors();
      mount.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
          '<div><h2 style="font-family:var(--font-serif);font-size:22px;color:#45060D;">Website Health Centre</h2><p class="field-hint">Runs real, non-destructive diagnostics on stylesheets, modules, media, storage, and connectivity.</p></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="runHealthBtn">Run Website Health Check</button>' +
        '</div>' +
        (lastHealthReport
          ? '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>Diagnostic Results</h3><span class="field-hint">Checked ' + window.SW.formatDate(lastHealthReport.ts) + '</span></div>' +
            '<div class="table-wrap"><table class="data-table"><thead><tr><th>Status</th><th>Check</th><th>Feature</th><th>Details</th><th>Recommended Action</th></tr></thead><tbody>' +
            lastHealthReport.checks.map((c) =>
              '<tr><td><span class="health-badge ' + c.status + '"><span class="health-dot health-' + c.status + '"></span>' + c.status.toUpperCase() + '</span></td>' +
              '<td><strong>' + esc(c.name) + '</strong></td><td>' + esc(c.feature) + '</td><td>' + esc(c.detail) + '</td><td class="field-hint">' + esc(c.solution) + '</td></tr>'
            ).join('') + '</tbody></table></div></div>'
          : '<div class="empty-state" style="margin-bottom:16px;"><h4>Health check not yet run</h4><p>Click "Run Website Health Check" above to inspect live application health.</p></div>') +
        '<div class="owner-card"><div class="owner-card-head"><h3>Captured Browser Runtime Errors (' + errs.length + ')</h3>' + (errs.length ? '<button type="button" class="btn btn-outline btn-sm" id="clearErrsBtn">Clear Log</button>' : '') + '</div>' +
          (errs.length
            ? '<div class="item-list">' + errs.map((e) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(e.message) + '</strong><span>' + esc(e.source) + ' • Last seen ' + window.SW.formatDate(e.lastSeen) + '</span></div><span class="badge badge-danger">' + e.count + '×</span></div>').join('') + '</div>'
            : '<p class="field-hint">No runtime JavaScript errors captured.</p>') +
        '</div>';
      mount.querySelector('#runHealthBtn').onclick = async () => { await runHealthCheck(); renderSection(mount); window.SW.toast('Health check completed.', 'ok'); };
      mount.querySelector('#clearErrsBtn')?.addEventListener('click', () => { o.clearHealthErrors(); renderSection(mount); });
      return;
    }

    if (activeSection === 'notifications') {
      const list = st.ownerNotifications || [];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Owner Notification Centre</h3><button type="button" class="btn btn-outline btn-sm" id="onReadAll">Mark All Read</button></div>' +
          (list.length
            ? '<div class="item-list">' + list.map((n) =>
                '<div class="item-row" style="' + (n.resolved ? 'opacity:0.6;' : '') + '">' +
                  '<div class="item-row-main"><strong>' + esc(n.title) + '</strong><span>' + esc(n.message) + ' • ' + window.SW.formatDate(n.ts) + '</span></div>' +
                  '<div style="display:flex;gap:6px;align-items:center;"><span class="badge ' + (n.priority === 'critical' ? 'badge-danger' : (n.priority === 'important' ? 'badge-warn' : '')) + '">' + esc(n.priority) + '</span>' +
                  (!n.resolved ? '<button type="button" class="btn btn-outline btn-sm" data-res-onot="' + esc(n.id) + '">Resolve</button>' : '<span class="badge badge-ok">Resolved</span>') + '</div>' +
                '</div>'
              ).join('') + '</div>'
            : '<div class="empty-state"><p>All clear — no owner alerts right now.</p></div>') +
        '</div>';
      mount.querySelector('#onReadAll').onclick = () => { st.ownerNotifications.forEach((x) => { x.read = true; }); o.saveStore(); renderSection(mount); };
      mount.querySelectorAll('[data-res-onot]').forEach((b) => b.onclick = () => {
        const item = st.ownerNotifications.find((x) => x.id === b.getAttribute('data-res-onot'));
        if (item) { item.resolved = true; item.read = true; o.saveStore(); renderSection(mount); }
      });
      return;
    }

    if (activeSection === 'edit_website') {
      const source = st.draft ? st.draft.content : st.published.content;
      const sections = st.draft ? st.draft.sections : st.published.sections;
      const pages = st.draft ? (st.draft.customPages || []) : (st.published.customPages || []);
      const keys = Object.keys(o.DEFAULT_CONTENT);

      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;">' +
          '<div class="owner-card-head"><h3>Public Website Content</h3>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              (editing ? '<button type="button" class="btn btn-outline btn-sm" id="cmsUndoBtn">Undo</button><button type="button" class="btn btn-outline btn-sm" id="cmsRedoBtn">Redo</button>' : '') +
              (draftDiff.length ? '<button type="button" class="btn btn-primary btn-sm" id="cmsPreviewPubBtn">Preview &amp; Publish (' + draftDiff.length + ')</button><button type="button" class="btn btn-ghost btn-sm" id="cmsDiscardBtn">Discard Draft</button>' : '') +
            '</div>' +
          '</div>' +
          '<p class="field-hint" style="margin-bottom:12px;">' + (editing ? 'Edit Mode is active. Click an individual <strong>Edit</strong> button beside any item to open its safe text editor.' : 'Currently in <strong>View Mode (Read-Only)</strong>. Click <strong>Enter Edit Mode</strong> in the top bar to enable individual Edit buttons.') + '</p>' +
          '<div class="item-list">' + keys.map((k) => {
            const changed = st.draft && (st.draft.content[k] || '') !== (st.published.content[k] || '');
            return '<div class="cms-row ' + (changed ? 'has-draft' : '') + '">' +
              '<div class="cms-row-main"><div class="cms-row-label">' + esc(k.replace(/_/g, ' ')) + (changed ? ' • DRAFT' : '') + '</div><div class="cms-row-value">' + esc(source[k] || '(empty)') + '</div></div>' +
              (editing ? '<button type="button" class="btn btn-outline btn-sm" data-cms-edit="' + esc(k) + '">Edit</button>' : '<span class="badge">Read-Only</span>') +
            '</div>';
          }).join('') + '</div>' +
        '</div>' +

        '<div class="grid-2">' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Homepage Sections</h3></div>' +
            '<div class="item-list">' + sections.map((s) =>
              '<div class="item-row"><div class="item-row-main"><strong>' + esc(s.label) + '</strong><span>Order #' + s.order + ' • ' + (s.visible ? 'Visible' : 'Hidden') + '</span></div>' +
              (editing ? '<button type="button" class="btn btn-outline btn-sm" data-toggle-sec="' + esc(s.id) + '">' + (s.visible ? 'Hide' : 'Restore') + '</button>' : '') + '</div>'
            ).join('') + '</div>' +
          '</div>' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Informational Pages</h3>' + (editing ? '<button type="button" class="btn btn-primary btn-sm" id="addCustomPageBtn">+ Add Page</button>' : '') + '</div>' +
            (pages.length ? '<div class="item-list">' + pages.map((p, idx) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(p.title) + '</strong><span>/' + esc(p.slug) + '</span></div>' + (editing ? '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-cpage="' + idx + '">Remove</button>' : '') + '</div>').join('') + '</div>' : '<p class="field-hint">No custom informational pages created yet.</p>') +
          '</div>' +
        '</div>';

      mount.querySelector('#cmsUndoBtn')?.addEventListener('click', () => { o.undoDraft(); renderSection(mount); });
      mount.querySelector('#cmsRedoBtn')?.addEventListener('click', () => { o.redoDraft(); renderSection(mount); });
      mount.querySelector('#cmsPreviewPubBtn')?.addEventListener('click', () => openPreviewDiffModal(() => renderSection(mount)));
      mount.querySelector('#cmsDiscardBtn')?.addEventListener('click', () => {
        window.SW.confirmDialog('Discard draft?', 'Remove all unpublished draft modifications?', () => { o.discardDraft(); renderSection(mount); }, 'Discard');
      });
      mount.querySelectorAll('[data-cms-edit]').forEach((btn) => btn.onclick = () => {
        if (!ensureEditWarning()) return;
        const key = btn.getAttribute('data-cms-edit');
        const cur = source[key] || '';
        window.SW.openModal('Edit: ' + key.replace(/_/g, ' '),
          '<p class="field-hint" style="margin-bottom:10px;">Plain text only. HTML tags and executable scripts are automatically stripped. Press <code>Escape</code> to close without publishing.</p>' +
          '<textarea id="cmsValIn" class="textarea" rows="5">' + esc(cur) + '</textarea>' +
          '<div class="modal-footer"><button type="button" class="btn btn-outline" id="cmsEdCancel">Cancel</button><button type="button" class="btn btn-primary" id="cmsEdSave">Save as Draft</button></div>',
          { onMount: (root, close) => {
            root.querySelector('#cmsEdCancel').onclick = close;
            root.querySelector('#cmsEdSave').onclick = () => {
              o.saveDraftContent(key, root.querySelector('#cmsValIn').value);
              window.SW.toast('Saved to draft. Publish when ready.', 'ok');
              close();
              renderSection(mount);
            };
          }});
      });
      mount.querySelectorAll('[data-toggle-sec]').forEach((b) => b.onclick = () => {
        if (!ensureEditWarning()) return;
        const dr = o.ensureDraft();
        const sec = dr.sections.find((x) => x.id === b.getAttribute('data-toggle-sec'));
        if (sec) { sec.visible = !sec.visible; o.saveStore(); renderSection(mount); }
      });
      mount.querySelector('#addCustomPageBtn')?.addEventListener('click', () => {
        if (!ensureEditWarning()) return;
        window.SW.openModal('Add Informational Page',
          '<form id="cpForm" class="form-grid">' +
            '<div class="field"><label>Title *</label><input id="cpTitle" class="input" required></div>' +
            '<div class="field"><label>Slug</label><input id="cpSlug" class="input" placeholder="study-guidelines"></div>' +
            '<div class="field col-span-full"><label>Content *</label><textarea id="cpBody" class="textarea" rows="5" required></textarea></div>' +
            '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="cpCancel">Cancel</button><button type="submit" class="btn btn-primary">Save Draft Page</button></div>' +
          '</form>',
          { onMount: (root, close) => {
            root.querySelector('#cpCancel').onclick = close;
            root.querySelector('#cpForm').addEventListener('submit', (e) => {
              e.preventDefault();
              const dr = o.ensureDraft();
              dr.customPages = dr.customPages || [];
              dr.customPages.push({ id: window.SW.uid('pg'), title: o.sanitizeText(root.querySelector('#cpTitle').value), slug: o.sanitizeText(root.querySelector('#cpSlug').value || 'page').toLowerCase().replace(/[^a-z0-9-]/g, '-'), body: o.sanitizeText(root.querySelector('#cpBody').value), publishedAt: new Date().toISOString() });
              o.saveStore(); close(); renderSection(mount);
            });
          }});
      });
      mount.querySelectorAll('[data-del-cpage]').forEach((b) => b.onclick = () => {
        if (!ensureEditWarning()) return;
        const dr = o.ensureDraft();
        const removed = dr.customPages.splice(Number(b.getAttribute('data-del-cpage')), 1)[0];
        if (removed) o.moveToOwnerRecycle('Informational Page', removed.title, removed);
        o.saveStore(); renderSection(mount);
      });
      return;
    }

    if (activeSection === 'features') {
      const features = st.draft ? st.draft.features : st.published.features;
      const statuses = ['Enabled', 'Disabled', 'Under Maintenance', 'Coming Soon', 'Owner Testing Only'];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Feature Manager (' + features.length + ')</h3>' +
          (draftDiff.length ? '<button type="button" class="btn btn-primary btn-sm" id="featPubBtn">Preview &amp; Publish (' + draftDiff.length + ')</button>' : '<span class="badge">' + (editing ? 'Edit Mode Active' : 'View Mode — Read-Only') + '</span>') +
        '</div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Disabling a feature never deletes existing student data. Controls are read-only until Edit Mode is enabled.</p>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Feature</th><th>Status</th><th>Navigation</th><th>Action</th></tr></thead><tbody>' +
        features.map((f) =>
          '<tr><td><strong>' + esc(f.name) + '</strong><div class="field-hint">' + esc(f.desc) + '</div></td>' +
          '<td><span class="badge ' + (f.status === 'Enabled' ? 'badge-ok' : (f.status === 'Disabled' ? 'badge-danger' : 'badge-warn')) + '">' + esc(f.status) + '</span></td>' +
          '<td>' + (f.hidden ? 'Hidden' : 'Visible') + '</td>' +
          '<td>' + (editing ? '<button type="button" class="btn btn-outline btn-sm" data-edit-feat="' + esc(f.key) + '">Edit</button>' : '<span class="field-hint">Locked</span>') + '</td></tr>'
        ).join('') + '</tbody></table></div></div>';

      mount.querySelector('#featPubBtn')?.addEventListener('click', () => openPreviewDiffModal(() => renderSection(mount)));
      mount.querySelectorAll('[data-edit-feat]').forEach((b) => b.onclick = () => {
        if (!ensureEditWarning()) return;
        const f = features.find((x) => x.key === b.getAttribute('data-edit-feat'));
        if (!f) return;
        window.SW.openModal('Edit Feature: ' + f.name,
          '<form id="fmForm" class="form-grid">' +
            '<div class="field"><label>Display Name</label><input id="fmName" class="input" value="' + esc(f.name) + '"></div>' +
            '<div class="field"><label>Status</label><select id="fmStatus" class="select">' + statuses.map((s) => '<option ' + (f.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
            '<div class="field col-span-full"><label>Maintenance / Status Message</label><input id="fmMsg" class="input" value="' + esc(f.message || '') + '" placeholder="Optional note shown to students"></div>' +
            '<label class="checkbox-label col-span-full"><input type="checkbox" id="fmHide" ' + (f.hidden ? 'checked' : '') + '> Hide from sidebar navigation</label>' +
            '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="fmCancel">Cancel</button><button type="submit" class="btn btn-primary">Save Draft</button></div>' +
          '</form>',
          { onMount: (root, close) => {
            root.querySelector('#fmCancel').onclick = close;
            root.querySelector('#fmForm').addEventListener('submit', (e) => {
              e.preventDefault();
              const nextSt = root.querySelector('#fmStatus').value;
              const apply = () => {
                o.saveDraftFeature(f.key, { name: root.querySelector('#fmName').value, status: nextSt, message: root.querySelector('#fmMsg').value, hidden: root.querySelector('#fmHide').checked });
                window.SW.toast('Feature change saved as draft.', 'ok');
                close();
                renderSection(mount);
              };
              if (nextSt === 'Disabled' && f.status !== 'Disabled') {
                window.SW.confirmDialog('Disable ' + f.name + '?', 'Students will not be able to open this feature after publishing, but all existing data will be preserved.', apply, 'Save Draft Disable');
              } else apply();
            });
          }});
      });
      return;
    }

    if (activeSection === 'announcements') {
      const list = st.announcements || [];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Smart Announcement Centre</h3>' + (editing ? '<button type="button" class="btn btn-primary btn-sm" id="addAnnBtn">+ New Announcement</button>' : '<span class="badge">View Mode</span>') + '</div>' +
        (list.length ? '<div class="item-list">' + list.map((a) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + esc(a.title) + '</strong><span>' + esc(a.body) + ' • Priority: ' + esc(a.priority) + (a.expiresAt ? ' • Expires ' + esc(a.expiresAt) : '') + '</span></div>' +
          '<div style="display:flex;gap:6px;align-items:center;"><span class="badge ' + (a.status === 'published' ? 'badge-ok' : 'badge-warn') + '">' + esc(a.status) + '</span>' +
          (editing ? (a.status !== 'published' ? '<button type="button" class="btn btn-primary btn-sm" data-pub-ann="' + esc(a.id) + '">Publish</button>' : '<button type="button" class="btn btn-outline btn-sm" data-arc-ann="' + esc(a.id) + '">Archive</button>') +
          '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-ann="' + esc(a.id) + '">Del</button>' : '') + '</div></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>No announcements yet. Enter Edit Mode to draft a website banner or notice.</p></div>') + '</div>';

      mount.querySelector('#addAnnBtn')?.addEventListener('click', () => {
        if (!ensureEditWarning()) return;
        window.SW.openModal('New Announcement',
          '<form id="anForm" class="form-grid">' +
            '<div class="field col-span-full"><label>Title *</label><input id="anTitle" class="input" required></div>' +
            '<div class="field col-span-full"><label>Description *</label><textarea id="anBody" class="textarea" rows="3" required></textarea></div>' +
            '<div class="field"><label>Priority</label><select id="anPrio" class="select"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></div>' +
            '<div class="field"><label>Expiration Date</label><input id="anExp" type="date" class="input"></div>' +
            '<div class="field col-span-full"><label>Optional Link (https://...)</label><input id="anLink" class="input" placeholder="https://"></div>' +
            '<label class="checkbox-label col-span-full"><input type="checkbox" id="anBanner" checked> Display as top announcement banner</label>' +
            '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="anCancel">Cancel</button><button type="submit" class="btn btn-primary">Save Draft</button></div>' +
          '</form>',
          { onMount: (root, close) => {
            root.querySelector('#anCancel').onclick = close;
            root.querySelector('#anForm').addEventListener('submit', (e) => {
              e.preventDefault();
              st.announcements.unshift({ id: window.SW.uid('ann'), title: o.sanitizeText(root.querySelector('#anTitle').value), body: o.sanitizeText(root.querySelector('#anBody').value), priority: root.querySelector('#anPrio').value, expiresAt: root.querySelector('#anExp').value, link: o.sanitizeUrl(root.querySelector('#anLink').value), showBanner: root.querySelector('#anBanner').checked, status: 'draft', createdAt: new Date().toISOString() });
              o.saveStore();
              window.SW_Sync && window.SW_Sync.saveAnnouncementCloud(st.announcements[0]);
              o.logAudit('Announcement Drafted', 'Announcements', '', root.querySelector('#anTitle').value, 'Success'); close(); renderSection(mount);
            });
          }});
      });
      mount.querySelectorAll('[data-pub-ann]').forEach((b) => b.onclick = () => {
        if (!ensureEditWarning()) return;
        const a = st.announcements.find((x) => x.id === b.getAttribute('data-pub-ann'));
        if (a) window.SW.confirmDialog('Publish announcement?', 'Display "' + a.title + '" to users?', () => { a.status = 'published'; o.saveStore(); window.SW_Sync && window.SW_Sync.saveAnnouncementCloud(a); o.logAudit('Announcement Published', 'Announcements', 'draft', a.title, 'Success'); o.applyPublishedConfigToApp(); renderSection(mount); }, 'Publish');
      });
      mount.querySelectorAll('[data-arc-ann]').forEach((b) => b.onclick = () => {
        const a = st.announcements.find((x) => x.id === b.getAttribute('data-arc-ann'));
        if (a) { a.status = 'archived'; o.saveStore(); o.applyPublishedConfigToApp(); renderSection(mount); }
      });
      mount.querySelectorAll('[data-del-ann]').forEach((b) => b.onclick = () => {
        const id = b.getAttribute('data-del-ann');
        const a = st.announcements.find((x) => x.id === id);
        if (!a) return;
        o.moveToOwnerRecycle('Announcement', a.title, a);
        st.announcements = st.announcements.filter((x) => x.id !== id);
        o.saveStore(); o.applyPublishedConfigToApp(); renderSection(mount);
      });
      return;
    }

    if (activeSection === 'owner_uploads') {
      const ownDocs = (d.resources || []).filter((r) => r.isOwnerPublished === true);
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Official Owner Content</h3><button type="button" class="btn btn-primary btn-sm" id="addOwnerResBtn">+ Publish Official Resource</button></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Items published here carry the <strong>Owner Published</strong> badge. Student-uploaded files are completely separate and cannot be edited or deleted here.</p>' +
        (ownDocs.length ? '<div class="item-list">' + ownDocs.map((r) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + esc(r.title) + ' <span class="badge badge-burgundy">Owner Published</span></strong><span>' + esc(r.type) + ' • ' + window.SW.formatDate(r.createdAt) + '</span></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-ores="' + esc(r.id) + '">Move to Recycle Bin</button></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>No owner-published official guides or notices uploaded yet.</p></div>') + '</div>';
      mount.querySelector('#addOwnerResBtn').onclick = () => {
        window.SW.openModal('Publish Official Owner Resource',
          '<form id="orForm" class="form-grid">' +
            '<div class="field col-span-full"><label>Title *</label><input id="orTitle" class="input" required placeholder="e.g., Semester Wallet Quick Guide"></div>' +
            '<div class="field"><label>Category</label><select id="orCat" class="select"><option>Website Update</option><option>Application Guide</option><option>Important Notice</option><option>Exam Information</option><option>Authorised Academic Resource</option></select></div>' +
            '<div class="field"><label>Semester</label><select id="orSem" class="select">' + window.SW.semesterOptionsHtml(1, false) + '</select></div>' +
            '<div class="field col-span-full"><label>Content / Notes</label><textarea id="orText" class="textarea" rows="4"></textarea></div>' +
            '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="orCancel">Cancel</button><button type="submit" class="btn btn-primary">Publish</button></div>' +
          '</form>',
          { onMount: (root, close) => {
            root.querySelector('#orCancel').onclick = close;
            root.querySelector('#orForm').addEventListener('submit', (e) => {
              e.preventDefault();
              window.SW.data.resources.unshift({
                id: window.SW.uid('res'), scope: 'library', visibility: 'shared', isOwnerPublished: true,
                uploaderId: 'OWNER_OFFICIAL', uploaderName: 'Semester Wallet Owner',
                title: o.sanitizeText(root.querySelector('#orTitle').value), type: root.querySelector('#orCat').value,
                semester: Number(root.querySelector('#orSem').value) || 1, textContent: o.sanitizeText(root.querySelector('#orText').value),
                downloads: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
              });
              window.SW.save(); o.logAudit('Owner Resource Published', 'Owner Uploads', '', root.querySelector('#orTitle').value, 'Success'); close(); renderSection(mount);
            });
          }});
      };
      mount.querySelectorAll('[data-del-ores]').forEach((b) => b.onclick = () => {
        const id = b.getAttribute('data-del-ores');
        const r = window.SW.data.resources.find((x) => x.id === id);
        if (!r || !r.isOwnerPublished) return; // Hard guard: NEVER delete student files!
        o.moveToOwnerRecycle('Owner Resource', r.title, r);
        window.SW.data.resources = window.SW.data.resources.filter((x) => x.id !== id);
        window.SW.save(); renderSection(mount);
      });
      return;
    }

    if (activeSection === 'testing') {
      const c = (st.draft ? st.draft.content : st.published.content);
      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>Private Owner Testing Mode</h3>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            ['desktop', 'tablet', 'mobile'].map((dev) => '<button type="button" class="btn btn-sm ' + (testDevice === dev ? 'btn-primary' : 'btn-outline') + '" data-tdev="' + dev + '">' + dev.charAt(0).toUpperCase() + dev.slice(1) + '</button>').join('') +
            '<button type="button" class="btn btn-outline btn-sm" id="toggleTestActive">' + (o.isTestingMode() ? 'Exit Testing' : 'Start Testing') + '</button>' +
          '</div>' +
        '</div>' +
        '<p class="field-hint">Isolated draft preview. Does not touch student accounts or impersonate real students.</p></div>' +
        '<div class="test-device-frame ' + testDevice + '">' +
          '<div style="background:#45060D;color:#FFF0DC;padding:28px 22px;text-align:center;">' +
            '<span class="eyebrow">' + esc(c.hero_eyebrow) + '</span>' +
            '<h2 style="font-family:var(--font-display);font-size:38px;font-weight:400;margin:8px 0;">' + esc(c.app_name) + '</h2>' +
            '<p style="font-family:var(--font-serif);font-size:18px;margin-bottom:6px;">' + esc(c.hero_heading) + '</p>' +
            '<p style="color:#E8D5B7;font-size:14px;margin-bottom:16px;">' + esc(c.hero_tagline) + '</p>' +
            '<span class="btn btn-ivory btn-sm">' + esc(c.hero_cta_primary) + '</span>' +
          '</div>' +
          '<div style="padding:20px;color:#3A050B;background:#FFF0DC;"><strong style="font-family:var(--font-serif);">' + esc(c.features_heading) + '</strong><p style="font-size:13.5px;margin-top:4px;">' + esc(c.features_subtitle) + '</p></div>' +
        '</div>';
      mount.querySelectorAll('[data-tdev]').forEach((b) => b.onclick = () => { testDevice = b.getAttribute('data-tdev'); renderSection(mount); });
      mount.querySelector('#toggleTestActive').onclick = () => { o.setTestingMode(!o.isTestingMode()); window.SW_OwnerConsole.refresh(); };
      return;
    }

    if (activeSection === 'users') {
      const accounts = window.SW.safeGet(window.SW.config.accountsKey, []);
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Registered Accounts (Privacy-Protected)</h3><span class="badge">' + accounts.length + ' Local Accounts</span></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Owner cannot view passwords, private documents, AI chats, attendance, grades, or delete student uploads.</p>' +
        (accounts.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Display Name</th><th>Registered</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          accounts.map((a) => {
            const dir = st.usersDirectory.find((u) => u.id === a.email) || { status: 'active', uploadRestricted: false };
            return '<tr><td><strong>' + esc(a.name) + '</strong></td><td>' + window.SW.formatDate(a.createdAt) + '</td><td><span class="badge">STUDENT</span></td>' +
              '<td><span class="badge ' + (dir.status === 'suspended' ? 'badge-danger' : 'badge-ok') + '">' + esc(dir.status) + (dir.uploadRestricted ? ' • Upload Restricted' : '') + '</span></td>' +
              '<td><button type="button" class="btn btn-outline btn-sm" data-tog-susp="' + esc(a.email) + '">' + (dir.status === 'suspended' ? 'Restore' : 'Suspend') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>'
          : '<div class="empty-state"><p>No registered accounts found in this browser.</p></div>') + '</div>';
      mount.querySelectorAll('[data-tog-susp]').forEach((b) => b.onclick = () => {
        const email = b.getAttribute('data-tog-susp');
        let dir = st.usersDirectory.find((u) => u.id === email);
        if (!dir) { dir = { id: email, status: 'active', uploadRestricted: false }; st.usersDirectory.push(dir); }
        const next = dir.status === 'suspended' ? 'active' : 'suspended';
        window.SW.confirmDialog((next === 'suspended' ? 'Suspend' : 'Restore') + ' account?', 'This action is logged and reversible. Existing student files are never deleted.', () => {
          dir.status = next;
          o.saveStore(); o.logAudit('Account ' + next, 'Users', '', email, 'Success'); renderSection(mount);
        });
      });
      return;
    }

    if (activeSection === 'reports') {
      const reps = st.reports || [];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Resource Reports &amp; Moderation</h3><span class="badge">' + reps.length + ' Reports</span></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Moderation controls <strong>public visibility only</strong>. The owner can never edit, replace, or delete another user\'s original uploaded file.</p>' +
        (reps.length ? '<div class="item-list">' + reps.map((r) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + esc(r.resourceTitle) + '</strong><span>Reason: ' + esc(r.reason) + ' • Uploader: ' + esc(r.uploaderName || 'Student') + '</span></div>' +
          '<div style="display:flex;gap:6px;"><span class="badge">' + esc(r.status) + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" data-hide-rep="' + esc(r.id) + '">' + (r.status === 'hidden' ? 'Restore Visibility' : 'Hide from Public') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-dis-rep="' + esc(r.id) + '">Dismiss</button></div></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>No reported resources awaiting moderation.</p></div>') + '</div>';
      mount.querySelectorAll('[data-hide-rep]').forEach((b) => b.onclick = () => {
        const rep = st.reports.find((x) => x.id === b.getAttribute('data-hide-rep'));
        if (!rep) return;
        const hide = rep.status !== 'hidden';
        rep.status = hide ? 'hidden' : 'open';
        const res = window.SW.data.resources.find((x) => x.id === rep.resourceId);
        if (res && !res.isOwnerPublished) res.hiddenByModeration = hide; // Visibility ONLY — original untouched
        if (window.SW_Cloud && window.SW_Cloud.isVerifiedOwner()) {
          window.SW_Cloud.moderateResourceVisibility(rep.resourceId, hide, rep.reason || '');
        }
        o.saveStore(); window.SW.save();
        o.logAudit(hide ? 'Hidden Shared Resource' : 'Restored Shared Resource', 'Moderation', '', rep.resourceTitle, 'Success');
        renderSection(mount);
      });
      mount.querySelectorAll('[data-dis-rep]').forEach((b) => b.onclick = () => {
        const rep = st.reports.find((x) => x.id === b.getAttribute('data-dis-rep'));
        if (rep) { rep.status = 'dismissed'; o.saveStore(); renderSection(mount); }
      });
      return;
    }

    if (activeSection === 'missing') {
      const zero = Object.entries(analytics.zeroResultTerms || {}).sort((a, b) => b[1] - a[1]);
      const unful = (d.requests || []).filter((r) => !r.fulfilled);
      mount.innerHTML =
        '<div class="grid-2">' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Zero-Result Search Demand</h3><span class="badge">' + zero.length + ' Terms</span></div>' +
            (zero.length ? '<div class="item-list">' + zero.map(([t, c]) => '<div class="item-row"><strong>' + esc(t) + '</strong><span class="badge badge-warn">' + c + ' searches</span></div>').join('') + '</div>' : '<p class="field-hint">No repeated zero-result search terms recorded yet.</p>') +
          '</div>' +
          '<div class="owner-card"><div class="owner-card-head"><h3>Unfulfilled Student Requests</h3><span class="badge">' + unful.length + '</span></div>' +
            (unful.length ? '<div class="item-list">' + unful.map((r) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(r.title) + '</strong><span>' + esc(r.subject) + ' • Sem ' + r.semester + '</span></div><span class="badge">' + (r.upvotes || 1) + ' votes</span></div>').join('') + '</div>' : '<p class="field-hint">All resource requests are fulfilled.</p>') +
          '</div>' +
        '</div>';
      return;
    }

    if (activeSection === 'feedback') {
      const fbs = st.feedback || [];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Feedback &amp; Support Tickets (' + fbs.length + ')</h3></div>' +
        (fbs.length ? '<div class="item-list">' + fbs.map((f) =>
          '<div class="item-row" style="flex-direction:column;align-items:stretch;">' +
            '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;"><strong>' + esc(f.ticketId) + ' — ' + esc(f.subject) + '</strong><span class="badge">' + esc(f.status) + '</span></div>' +
            '<p class="field-hint">' + esc(f.category) + ' • ' + esc(f.description) + '</p>' +
            '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-outline btn-sm" data-rep-fb="' + esc(f.id) + '">Reply</button><button type="button" class="btn btn-primary btn-sm" data-res-fb="' + esc(f.id) + '">Mark Resolved</button></div>' +
          '</div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>No student feedback tickets submitted yet.</p></div>') + '</div>';
      mount.querySelectorAll('[data-res-fb]').forEach((b) => b.onclick = () => {
        const f = st.feedback.find((x) => x.id === b.getAttribute('data-res-fb'));
        if (f) { f.status = 'Resolved'; o.saveStore(); renderSection(mount); }
      });
      mount.querySelectorAll('[data-rep-fb]').forEach((b) => b.onclick = () => {
        const f = st.feedback.find((x) => x.id === b.getAttribute('data-rep-fb'));
        if (!f) return;
        const msg = window.prompt('Reply to ticket ' + f.ticketId + ':');
        if (msg && msg.trim()) { f.replies.push({ by: 'Owner', text: o.sanitizeText(msg), ts: new Date().toISOString() }); f.status = 'Under Review'; o.saveStore(); window.SW.toast('Reply saved.', 'ok'); renderSection(mount); }
      });
      return;
    }

    if (activeSection === 'voting') {
      const votes = st.featureVotes || [];
      const statuses = ['Submitted','Under Review','Accepted','Planned','In Development','Testing','Released','Declined'];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Feature Voting &amp; Roadmap</h3></div>' +
        (votes.length ? '<div class="item-list">' + votes.map((v) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + esc(v.title) + '</strong><span>' + esc(v.description || '') + ' • ' + (v.votes || 0) + ' votes</span></div>' +
          '<select class="select" style="width:auto;" data-vote-st="' + esc(v.id) + '">' + statuses.map((s) => '<option ' + (v.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>No student feature suggestions submitted yet.</p></div>') + '</div>';
      mount.querySelectorAll('[data-vote-st]').forEach((sel) => sel.onchange = () => {
        const v = st.featureVotes.find((x) => x.id === sel.getAttribute('data-vote-st'));
        if (v) { v.status = sel.value; o.saveStore(); o.logAudit('Roadmap Updated', 'Feature Voting', '', v.title + ' → ' + sel.value, 'Success'); }
      });
      return;
    }

    if (activeSection === 'ai_service') {
      const ai = st.aiSettings;
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>AI Service Management</h3><span class="badge">' + (d.cloudConfig.aiEndpointUrl ? 'Backend Configured' : 'Offline — Keys Stay Server-Side') + '</span></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Private AI conversations and API keys are never shown in this console.</p>' +
        '<form id="aiSetForm" class="form-grid">' +
          '<label class="checkbox-label"><input type="checkbox" id="aiEnChk" ' + (ai.enabled ? 'checked' : '') + '> Enable Semester AI</label>' +
          '<label class="checkbox-label"><input type="checkbox" id="aiVoiceChk" ' + (ai.voiceEnabled ? 'checked' : '') + '> Enable English Voice Mode</label>' +
          '<div class="field"><label>Daily Request Limit / Student</label><input id="aiLimIn" type="number" min="1" class="input" value="' + esc(ai.dailyLimitPerUser) + '"></div>' +
          '<div class="field"><label>Maintenance Message</label><input id="aiMsgIn" class="input" value="' + esc(ai.maintenanceMessage) + '"></div>' +
          '<div class="field col-span-full"><label>AI Welcome Message</label><input id="aiWelIn" class="input" value="' + esc(ai.welcomeMessage) + '"></div>' +
          '<div class="col-span-full"><button type="submit" class="btn btn-primary btn-sm">Save AI Service Policy</button></div>' +
        '</form></div>';
      mount.querySelector('#aiSetForm').onsubmit = (e) => {
        e.preventDefault();
        ai.enabled = mount.querySelector('#aiEnChk').checked;
        ai.voiceEnabled = mount.querySelector('#aiVoiceChk').checked;
        ai.dailyLimitPerUser = Number(mount.querySelector('#aiLimIn').value) || 40;
        ai.maintenanceMessage = o.sanitizeText(mount.querySelector('#aiMsgIn').value);
        ai.welcomeMessage = o.sanitizeText(mount.querySelector('#aiWelIn').value);
        o.saveStore(); o.logAudit('AI Service Updated', 'AI Service', '', 'enabled=' + ai.enabled, 'Success'); window.SW.toast('AI service settings saved.', 'ok');
      };
      return;
    }

    if (activeSection === 'storage') {
      const sl = st.storageLimits;
      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>System Storage Overview</h3></div><div id="ownStorageBox" class="field-hint">Calculating real IndexedDB &amp; LocalStorage usage...</div></div>' +
        '<div class="owner-card"><div class="owner-card-head"><h3>Upload Limits &amp; Policy</h3></div><form id="stLimForm" class="form-grid">' +
          '<div class="field"><label>Max Upload Size (MB)</label><input id="slMax" type="number" min="1" max="100" class="input" value="' + esc(sl.maxUploadMB) + '"></div>' +
          '<div class="field"><label>Warning Threshold (%)</label><input id="slWarn" type="number" min="50" max="99" class="input" value="' + esc(sl.warningThresholdPct) + '"></div>' +
          '<div class="field col-span-full"><label>Allowed Formats (comma separated)</label><input id="slFmt" class="input" value="' + esc(sl.allowedFormats) + '"></div>' +
          '<div class="col-span-full"><button type="submit" class="btn btn-primary btn-sm">Save Policy</button></div>' +
        '</form><p class="field-hint" style="margin-top:10px;">Student files are never auto-deleted to free storage.</p></div>';
      window.SW.getStorageStats().then((s) => {
        const el = mount.querySelector('#ownStorageBox');
        if (el) el.innerHTML = '<strong>' + window.SW.formatBytes(s.totalBytes) + '</strong> used across <strong>' + s.filesCount + '</strong> local IndexedDB file(s) and records.';
      });
      mount.querySelector('#stLimForm').onsubmit = (e) => {
        e.preventDefault();
        sl.maxUploadMB = Number(mount.querySelector('#slMax').value) || 15;
        sl.warningThresholdPct = Number(mount.querySelector('#slWarn').value) || 80;
        sl.allowedFormats = o.sanitizeText(mount.querySelector('#slFmt').value);
        o.saveStore(); window.SW.toast('Storage limits saved.', 'ok');
      };
      return;
    }

    if (activeSection === 'maintenance') {
      const m = st.maintenance;
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Maintenance Mode</h3><span class="badge ' + (m.active ? 'badge-danger' : 'badge-ok') + '">' + (m.active ? 'ACTIVE' : 'Normal Operation') + '</span></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">All student records remain safe and intact. The Owner retains access to the Owner Console during maintenance.</p>' +
        '<form id="maintForm" class="form-grid">' +
          '<div class="field"><label>Maintenance Title</label><input id="mtTitle" class="input" value="' + esc(m.title) + '"></div>' +
          '<div class="field"><label>Expected Return Time</label><input id="mtEnd" class="input" placeholder="e.g., 10:00 PM IST" value="' + esc(m.expectedEnd) + '"></div>' +
          '<div class="field col-span-full"><label>Explanation</label><textarea id="mtMsg" class="textarea" rows="3">' + esc(m.message) + '</textarea></div>' +
          '<div class="col-span-full" style="display:flex;gap:10px;flex-wrap:wrap;">' +
            '<button type="submit" class="btn btn-outline btn-sm">Save Message</button>' +
            '<button type="button" class="btn ' + (m.active ? 'btn-primary' : 'btn-danger') + ' btn-sm" id="toggleMaintBtn">' + (m.active ? 'End Maintenance' : 'Start Maintenance') + '</button>' +
          '</div>' +
        '</form></div>';
      mount.querySelector('#maintForm').onsubmit = (e) => {
        e.preventDefault();
        m.title = o.sanitizeText(mount.querySelector('#mtTitle').value);
        m.expectedEnd = o.sanitizeText(mount.querySelector('#mtEnd').value);
        m.message = o.sanitizeText(mount.querySelector('#mtMsg').value);
        o.saveStore(); window.SW.toast('Maintenance message saved.', 'ok');
      };
      mount.querySelector('#toggleMaintBtn').onclick = () => {
        o.requireReauth(() => {
          m.active = !m.active;
          o.saveStore();
          o.logAudit(m.active ? 'Maintenance Started' : 'Maintenance Ended', 'Maintenance Mode', !m.active, m.active, 'Success');
          o.applyPublishedConfigToApp();
          renderSection(mount);
        });
      };
      return;
    }

    if (activeSection === 'emergency') {
      const actions = [
        ['pause_reg', 'Pause Registrations', 'Prevents new student signups temporarily. Existing users remain unaffected.'],
        ['pause_up', 'Pause New Uploads', 'Blocks new file uploads while preserving all existing uploaded files.'],
        ['pause_dl', 'Pause Downloads', 'Temporarily pauses downloads across shared listings.'],
        ['pause_ai', 'Disable AI Service', 'Pauses Semester AI requests immediately.'],
        ['maint_on', 'Activate Maintenance Mode', 'Displays the maintenance screen to students while keeping Owner Console accessible.']
      ];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Emergency Control Centre</h3><button type="button" class="btn btn-primary btn-sm" id="restoreNormalBtn">Restore Normal Operation</button></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">No emergency action ever deletes student data. Every action requires explicit verification.</p>' +
        '<div class="item-list">' + actions.map(([id, title, desc]) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + title + '</strong><span>' + desc + '</span></div>' +
          '<button type="button" class="btn btn-danger btn-sm" data-emg="' + id + '">Activate</button></div>'
        ).join('') + '</div></div>';
      mount.querySelectorAll('[data-emg]').forEach((b) => b.onclick = () => {
        const act = b.getAttribute('data-emg');
        o.requireReauth(() => {
          const map = { pause_reg: 'registration', pause_up: 'uploads', pause_dl: 'downloads' };
          if (map[act]) {
            const f = st.published.features.find((x) => x.key === map[act]);
            if (f) f.status = 'Disabled';
          } else if (act === 'pause_ai') { st.aiSettings.enabled = false; }
          else if (act === 'maint_on') { st.maintenance.active = true; }
          o.saveStore(); o.logAudit('Emergency Action: ' + act, 'Emergency Controls', 'Normal', 'Paused', 'Success'); o.applyPublishedConfigToApp(); window.SW.toast('Emergency control activated.', 'warn');
        });
      });
      mount.querySelector('#restoreNormalBtn').onclick = () => {
        o.requireReauth(() => {
          ['registration', 'uploads', 'downloads'].forEach((k) => {
            const f = st.published.features.find((x) => x.key === k);
            if (f) f.status = 'Enabled';
          });
          st.aiSettings.enabled = true;
          st.maintenance.active = false;
          o.saveStore(); o.logAudit('Restored Normal Operation', 'Emergency Controls', 'Restricted', 'Normal', 'Success'); o.applyPublishedConfigToApp(); window.SW.toast('Normal operation restored.', 'ok');
        });
      };
      return;
    }

    if (activeSection === 'audit') {
      const logs = o.getAuditLogs();
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Immutable Change History &amp; Audit Logs</h3><button type="button" class="btn btn-outline btn-sm" id="expAuditBtn">Export JSON</button></div>' +
        (logs.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Action</th><th>Section</th><th>Previous</th><th>Updated</th><th>Mode</th></tr></thead><tbody>' +
          logs.slice(0, 60).map((l) => '<tr><td>' + window.SW.formatDate(l.ts) + '</td><td><strong>' + esc(l.actionType) + '</strong></td><td>' + esc(l.section) + '</td><td class="field-hint">' + esc(l.prevVal || '—') + '</td><td>' + esc(l.nextVal || '—') + '</td><td><span class="badge">' + esc(l.mode) + '</span></td></tr>').join('') +
        '</tbody></table></div>' : '<p class="field-hint">No audit entries yet.</p>') + '</div>';
      mount.querySelector('#expAuditBtn').onclick = () => {
        const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'semester-wallet-audit-logs.json'; a.click(); URL.revokeObjectURL(url);
      };
      return;
    }

    if (activeSection === 'backups') {
      const vers = st.versions || [];
      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>Configuration Backups</h3><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-primary btn-sm" id="expOwnCfgBtn">Export Config JSON</button><label class="btn btn-outline btn-sm" style="cursor:pointer;">Import Config<input type="file" id="impOwnCfgIn" accept="application/json" hidden></label></div></div>' +
        '<p class="field-hint">Owner exports exclude private student documents, personal records, and AI conversations. Last backup: ' + (st.backupMeta.lastBackupAt ? window.SW.formatDate(st.backupMeta.lastBackupAt) : 'None yet') + '</p></div>' +
        '<div class="owner-card"><div class="owner-card-head"><h3>Website Time Machine (' + vers.length + ' Snapshots)</h3></div>' +
        (vers.length ? '<div class="item-list">' + vers.map((v) =>
          '<div class="item-row"><div class="item-row-main"><strong>Version ' + v.version + ' — ' + esc(v.summary) + '</strong><span>' + window.SW.formatDate(v.ts) + ' • ' + (v.changes || []).length + ' recorded change(s)</span></div>' +
          '<button type="button" class="btn btn-outline btn-sm" data-rest-ver="' + esc(v.id) + '">Restore</button></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>Snapshots are created automatically before every published change.</p></div>') + '</div>';
      mount.querySelector('#expOwnCfgBtn').onclick = () => o.exportOwnerConfig();
      mount.querySelector('#impOwnCfgIn').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try { await o.importOwnerConfig(f); window.SW.toast('Owner configuration imported.', 'ok'); renderSection(mount); }
        catch (err) { window.SW.toast(err.message, 'danger'); }
      };
      mount.querySelectorAll('[data-rest-ver]').forEach((b) => b.onclick = () => {
        window.SW.confirmDialog('Restore previous configuration?', 'This rolls back public website content and feature flags only. Student records remain untouched.', () => {
          o.restoreVersion(b.getAttribute('data-rest-ver'));
          window.SW.toast('Configuration restored.', 'ok');
          renderSection(mount);
        }, 'Restore');
      });
      return;
    }

    if (activeSection === 'recycle') {
      const bin = st.recycleBin || [];
      mount.innerHTML =
        '<div class="owner-card"><div class="owner-card-head"><h3>Owner Recycle Bin (Owner-Created Content Only)</h3><span class="badge">' + st.recycleRetentionDays + '-day recovery</span></div>' +
        '<p class="field-hint" style="margin-bottom:14px;">Student recycle bins are kept strictly separate. Restore deleted announcements, pages, or owner-created notices here.</p>' +
        (bin.length ? '<div class="item-list">' + bin.map((item) =>
          '<div class="item-row"><div class="item-row-main"><strong>' + esc(item.label) + '</strong><span>' + esc(item.itemType) + ' • Deleted ' + window.SW.formatDate(item.deletedAt) + '</span></div>' +
          '<div style="display:flex;gap:6px;"><button type="button" class="btn btn-outline btn-sm" data-rb-rest="' + esc(item.id) + '">Restore</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-rb-perm="' + esc(item.id) + '">Delete Forever</button></div></div>'
        ).join('') + '</div>' : '<div class="empty-state"><p>Owner recycle bin is empty.</p></div>') + '</div>';
      mount.querySelectorAll('[data-rb-rest]').forEach((b) => b.onclick = () => {
        const item = st.recycleBin.find((x) => x.id === b.getAttribute('data-rb-rest'));
        if (!item) return;
        if (item.itemType === 'Announcement') st.announcements.unshift(item.data);
        else if (item.itemType === 'Owner Resource') window.SW.data.resources.unshift(item.data);
        st.recycleBin = st.recycleBin.filter((x) => x.id !== item.id);
        o.saveStore(); window.SW.save(); renderSection(mount);
      });
      mount.querySelectorAll('[data-rb-perm]').forEach((b) => b.onclick = () => {
        const id = b.getAttribute('data-rb-perm');
        window.SW.confirmDialog('Permanently delete?', 'This owner-created item cannot be recovered after permanent deletion.', () => {
          st.recycleBin = st.recycleBin.filter((x) => x.id !== id); o.saveStore(); renderSection(mount);
        }, 'Delete Forever');
      });
      return;
    }

    if (activeSection === 'security') {
      const sess = window.SW.data.sessionsLog || [];
      mount.innerHTML =
        '<div class="owner-card" style="margin-bottom:16px;"><div class="owner-card-head"><h3>Owner Account Security</h3><span class="badge ' + (o.isVerifiedBackend() ? 'badge-ok' : 'badge-warn') + '">' + (o.isVerifiedBackend() ? 'Backend Verified' : 'Local Preview Only') + '</span></div>' +
        '<div class="form-grid" style="margin-bottom:12px;">' +
          '<div class="field"><label>Edit Mode Auto-Exit (minutes of inactivity)</label><input id="secTimeoutIn" type="number" min="2" max="120" class="input" value="' + esc(st.securityPrefs.editTimeoutMinutes) + '"></div>' +
          '<div class="field"><label>Two-Factor Authentication (2FA)</label><p class="field-hint">Enable MFA/TOTP directly in Supabase Auth for your single verified owner UUID.</p></div>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="saveSecBtn">Save Security Timeout</button> ' +
        '<button type="button" class="btn btn-danger btn-sm" id="secRevokeBtn">Revoke All Sessions</button></div>' +
        '<div class="owner-card"><div class="owner-card-head"><h3>Recent Login History</h3></div>' +
          (sess.length ? '<div class="item-list">' + sess.map((s) => '<div class="item-row"><strong>' + esc(s.label) + '</strong><span class="field-hint">' + window.SW.formatDate(s.createdAt) + '</span></div>').join('') + '</div>' : '<p class="field-hint">No sessions recorded.</p>') +
        '</div>';
      mount.querySelector('#saveSecBtn').onclick = () => {
        st.securityPrefs.editTimeoutMinutes = Math.max(2, Number(mount.querySelector('#secTimeoutIn').value) || 15);
        o.saveStore(); window.SW.toast('Edit Mode inactivity timeout saved.', 'ok');
      };
      mount.querySelector('#secRevokeBtn').onclick = () => o.requireReauth(() => { o.resetOwnerState(); window.SW_Auth.revokeAllSessions(); });
    }
  }

  /* ---- Full Owner Console Shell ---- */
  function render() {
    const mount = document.getElementById('ownerView');
    if (!mount) return;
    if (!window.SW_Owner.hasOwnerAccess()) {
      window.SW.toast('Access denied: verified owner account required.', 'danger');
      window.SW_Nav.go('dashboard', false);
      return;
    }

    const editing = isEdit();
    const draftCount = window.SW_Owner.computeDraftDiff().length;

    mount.innerHTML =
      '<div class="owner-shell">' +
        '<aside id="ownerSidebar" class="owner-sidebar">' +
          '<div class="owner-sidebar-brand">' +
            '<div class="brand-link"><img src="assets/icons/logo.svg" alt="Semester Wallet" class="brand-mark" width="28" height="28"><span class="brand-name"><strong style="font-size:15px;">OWNER CONSOLE</strong><span>Management Portal</span></span></div>' +
          '</div>' +
          '<nav class="owner-sidebar-nav">' +
            NAV_GROUPS.map((g) =>
              '<div class="owner-group" data-ogroup="' + g.id + '">' +
                '<button type="button" class="owner-group-toggle"><span>' + g.label + '</span><span>▾</span></button>' +
                '<div class="owner-group-items">' +
                  g.items.map(([id, lbl]) => '<button type="button" class="owner-nav-item ' + (activeSection === id ? 'active' : '') + '" data-osec="' + id + '">' + lbl + '</button>').join('') +
                '</div>' +
              '</div>'
            ).join('') +
          '</nav>' +
          '<div class="owner-sidebar-footer">' +
            '<button type="button" class="owner-nav-item" id="ownPreviewStudentBtn">Preview as Student</button>' +
            '<button type="button" class="owner-nav-item" id="ownReturnSiteBtn">Return to Website</button>' +
            (editing ? '<button type="button" class="owner-nav-item" id="ownSideExitEditBtn" style="color:#F28B94;">Exit Edit Mode</button>' : '') +
            '<button type="button" class="owner-nav-item" id="ownLogoutBtn">Logout</button>' +
          '</div>' +
        '</aside>' +

        '<div class="owner-main">' +
          '<header class="owner-topbar">' +
            '<div class="owner-topbar-left">' +
              '<button type="button" class="icon-btn owner-menu-btn" id="ownMobMenuBtn" aria-label="Open owner menu"><svg class="icon" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
              '<h1 class="owner-topbar-title">' + esc(SECTION_TITLES[activeSection] || 'Owner Console') + '</h1>' +
              '<span class="mode-pill ' + (editing ? 'mode-pill-edit' : 'mode-pill-view') + '">' + (editing ? 'Edit Mode' : 'View Mode (Read-Only)') + '</span>' +
              (window.SW_Owner.isTestingMode() ? '<span class="mode-pill mode-pill-test">Testing Mode Active</span>' : '') +
            '</div>' +
            '<div class="owner-topbar-right">' +
              (draftCount > 0 ? '<button type="button" class="btn btn-outline btn-sm" id="ownTopPreviewBtn">Preview Draft (' + draftCount + ')</button>' : '') +
              (editing
                ? '<button type="button" class="btn btn-danger btn-sm" id="ownToggleEditBtn">Exit Edit Mode</button>'
                : '<button type="button" class="btn btn-primary btn-sm" id="ownToggleEditBtn">Enter Edit Mode</button>') +
            '</div>' +
          '</header>' +

          (editing ? '<div class="owner-edit-banner"><span><strong>Edit Mode is active.</strong> Nothing auto-publishes. Click individual <strong>Edit</strong> buttons beside supported items to open their editor.</span><span style="opacity:0.85;">Auto-exits after ' + window.SW_Owner.store.securityPrefs.editTimeoutMinutes + 'm inactivity</span></div>' : '') +

          '<main id="ownerSectionMount" class="owner-content"></main>' +
        '</div>' +
      '</div>';

    renderSection(mount.querySelector('#ownerSectionMount'));
    // Hydrate live cloud owner tables when verified owner opens console
    if (window.SW_Sync && window.SW_Cloud && window.SW_Cloud.isVerifiedOwner() && !mount.dataset.cloudPulled) {
      mount.dataset.cloudPulled = '1';
      window.SW_Sync.pullOwnerData().then((ok) => {
        if (ok) renderSection(mount.querySelector('#ownerSectionMount'));
      });
    }

    // Collapsible nav groups
    mount.querySelectorAll('.owner-group-toggle').forEach((btn) => {
      btn.onclick = () => btn.closest('.owner-group').classList.toggle('collapsed');
    });
    mount.querySelectorAll('[data-osec]').forEach((btn) => {
      btn.onclick = () => {
        activeSection = btn.getAttribute('data-osec');
        window.SW_Owner.bumpEditActivity();
        render();
      };
    });
    mount.querySelector('#ownMobMenuBtn')?.addEventListener('click', () => mount.querySelector('#ownerSidebar').classList.toggle('mobile-open'));
    mount.querySelector('#ownToggleEditBtn').onclick = () => {
      if (editing) {
        if (draftCount > 0) {
          window.SW.confirmDialog('Exit Edit Mode?', 'You have ' + draftCount + ' unpublished draft change(s). They will remain saved as drafts.', () => {
            window.SW_Owner.exitOwnerEditMode(); render();
          }, 'Exit Edit Mode');
        } else {
          window.SW_Owner.exitOwnerEditMode(); render();
        }
      } else {
        window.SW_Owner.enterOwnerEditMode();
        render();
      }
    };
    mount.querySelector('#ownSideExitEditBtn')?.addEventListener('click', () => { window.SW_Owner.exitOwnerEditMode(); render(); });
    mount.querySelector('#ownTopPreviewBtn')?.addEventListener('click', () => openPreviewDiffModal(() => render()));
    mount.querySelector('#ownPreviewStudentBtn').onclick = () => { window.SW_Owner.exitOwnerEditMode(); window.SW_Nav.go('dashboard', false); };
    mount.querySelector('#ownReturnSiteBtn').onclick = () => { window.SW_Owner.exitOwnerEditMode(); window.SW_Nav.go('home', false); };
    mount.querySelector('#ownLogoutBtn').onclick = () => { window.SW_Owner.resetOwnerState(); window.SW_Auth.logout(); };
  }

  window.SW_OwnerConsole = {
    render: render,
    refresh: () => {
      const ov = document.getElementById('ownerView');
      if (ov && !ov.hidden) render();
    }
  };
})();
