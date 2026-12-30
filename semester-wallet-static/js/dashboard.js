/* ============================================================
   SEMESTER WALLET 2.0 — DASHBOARD, NOTIFICATIONS & SETTINGS
   All statistics compute live from real stored records.
   ============================================================ */

(function () {
  'use strict';

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  function computeMetrics() {
    const d = window.SW.data;
    const subjects = d.subjects || [];
    const totalConducted = subjects.reduce((s, x) => s + (Number(x.conducted) || 0), 0);
    const totalAttended = subjects.reduce((s, x) => s + (Number(x.attended) || 0), 0);
    const attendancePct = totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 1000) / 10 : null;

    // Credit-weighted CGPA across graded subjects
    let wSum = 0;
    let cSum = 0;
    const semStats = {};
    subjects.forEach((s) => {
      const cr = Number(s.credits) || 0;
      const gp = s.gradePoint !== '' && s.gradePoint !== null && s.gradePoint !== undefined ? Number(s.gradePoint) : null;
      if (cr > 0 && gp !== null && !isNaN(gp)) {
        wSum += cr * gp;
        cSum += cr;
        if (!semStats[s.semester]) semStats[s.semester] = { w: 0, c: 0 };
        semStats[s.semester].w += cr * gp;
        semStats[s.semester].c += cr;
      }
    });
    const cgpa = cSum > 0 ? Math.round((wSum / cSum) * 100) / 100 : null;
    const semTrend = Object.keys(semStats)
      .map(Number)
      .sort((a, b) => a - b)
      .map((sem) => ({ sem: 'S' + sem, sgpa: Math.round((semStats[sem].w / semStats[sem].c) * 100) / 100 }));

    const pendingAssign = (d.assignments || []).filter((a) => a.status !== 'completed').length;
    const completedAssign = (d.assignments || []).filter((a) => a.status === 'completed').length;
    const totalAssign = pendingAssign + completedAssign;

    const libCount = (d.resources || []).filter((r) => r.scope === 'library' || r.scope === 'paper').length;
    const personalCount = (d.resources || []).filter((r) => r.scope === 'personal').length;

    return {
      attendancePct: attendancePct,
      totalConducted: totalConducted,
      totalAttended: totalAttended,
      cgpa: cgpa,
      semTrend: semTrend,
      pendingAssign: pendingAssign,
      completedAssign: completedAssign,
      totalAssign: totalAssign,
      libCount: libCount,
      personalCount: personalCount,
      downloads: d.downloadsCount || 0
    };
  }

  function renderAttendanceRing(pct, minReq) {
    const r = 23;
    const circ = 2 * Math.PI * r;
    const val = pct === null ? 0 : Math.max(0, Math.min(100, pct));
    const offset = circ * (1 - val / 100);
    const color = pct === null ? 'rgba(121,11,19,0.22)' : (pct >= minReq ? '#3B6B4F' : '#A61020');
    return (
      '<svg class="kpi-ring" viewBox="0 0 56 56" aria-hidden="true">' +
        '<circle cx="28" cy="28" r="' + r + '" fill="none" stroke="rgba(121,11,19,0.14)" stroke-width="5"/>' +
        '<circle cx="28" cy="28" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="5" stroke-linecap="round" ' +
          'stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '" transform="rotate(-90 28 28)"/>' +
        '<text x="28" y="32" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">' + (pct === null ? '—' : Math.round(pct) + '%') + '</text>' +
      '</svg>'
    );
  }

  function drawMiniCgpaChart(canvas, trend) {
    if (!canvas || !canvas.parentElement) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = Math.max(220, canvas.parentElement.clientWidth || 300);
    const h = canvas.height = 175;
    ctx.clearRect(0, 0, w, h);

    if (!trend.length) {
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-muted') || '#845458';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      window.SW.drawWrappedCanvasText(
        ctx,
        'Add graded subjects in SGPA & CGPA to chart your trend.',
        w / 2, h / 2, Math.max(150, w - 32), 18
      );
      return;
    }

    const pad = 28;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const lineColor = isDark ? '#E8D5B7' : '#790B13';
    const gridColor = isDark ? 'rgba(232,213,183,0.14)' : 'rgba(121,11,19,0.12)';
    const textColor = isDark ? '#FFF0DC' : '#45060D';

    // Grid
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad + (i / 4) * (h - pad * 2);
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(w - 16, y);
      ctx.stroke();
    }

    const maxV = Math.max(10, ...trend.map((t) => t.sgpa));
    const stepX = trend.length === 1 ? 0 : (w - pad - 24) / (trend.length - 1);

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    trend.forEach((pt, i) => {
      const x = trend.length === 1 ? w / 2 : pad + i * stepX;
      const y = h - pad - (pt.sgpa / maxV) * (h - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    trend.forEach((pt, i) => {
      const x = trend.length === 1 ? w / 2 : pad + i * stepX;
      const y = h - pad - (pt.sgpa / maxV) * (h - pad * 2);
      ctx.fillStyle = '#A61020';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = textColor;
      ctx.fillText(pt.sgpa.toFixed(2), x, y - 9);
      ctx.fillText(pt.sem, x, h - 8);
    });
  }

  function renderBadgesList() {
    const d = window.SW.data;
    const contribCount = (d.contributions || []).length;
    const labCount = (d.labs || []).filter((l) => l.status === 'submitted' || l.status === 'signed').length;
    const fulfilled = (d.requests || []).filter((r) => r.fulfilled).length;
    const subjectsWithNotes = new Set((d.resources || []).filter((r) => r.inherited).map((r) => r.subject)).size;
    const badges = [
      { title: 'First Contributor', req: 'Share 1 inherited resource', earned: contribCount >= 1 },
      { title: 'Knowledge Sharer', req: 'Share 5 archived resources', earned: contribCount >= 5 },
      { title: 'Subject Specialist', req: 'Cover 3+ subjects', earned: subjectsWithNotes >= 3 },
      { title: 'Laboratory Expert', req: 'Submit 5+ lab records', earned: labCount >= 5 },
      { title: 'Senior Mentor', req: 'Fulfill 2+ requests', earned: fulfilled >= 2 },
      { title: 'Semester Hero', req: 'Maintain 100% assignment completion', earned: d.assignments.length >= 3 && d.assignments.every((a) => a.status === 'completed') },
      { title: 'Academic Legacy', req: 'Share 10+ batch archive items', earned: contribCount >= 10 }
    ];
    return badges.map((b) =>
      '<div class="reward-card ' + (b.earned ? 'earned' : '') + '">' +
        '<div style="margin-bottom:6px;"><svg class="icon icon-md" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg></div>' +
        '<strong style="display:block;font-family:var(--font-serif);font-size:15px;">' + window.SW.esc(b.title) + '</strong>' +
        '<span style="font-size:12px;opacity:0.85;">' + (b.earned ? 'Earned' : window.SW.esc(b.req)) + '</span>' +
      '</div>'
    ).join('');
  }

  function render(mount) {
    const d = window.SW.data;
    const p = d.profile || {};
    const m = computeMetrics();
    const esc = window.SW.esc;
    const name = p.name || 'Scholar';
    const metaParts = [
      p.currentSemester ? 'Semester ' + p.currentSemester : '',
      p.branch || '',
      p.admissionYear ? 'Batch ' + p.admissionYear : '',
      p.college || ''
    ].filter(Boolean);

    const todayDay = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayClasses = (d.timetable || []).filter((t) => (t.day || '').toLowerCase() === todayDay.toLowerCase())
      .sort((a, b) => String(a.start).localeCompare(String(b.start)));

    const deadlines = (d.assignments || [])
      .filter((a) => a.status !== 'completed')
      .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
      .slice(0, 4);

    const recentDocs = (d.recentlyOpened || [])
      .map((id) => (d.resources || []).find((r) => r.id === id))
      .filter(Boolean)
      .slice(0, 4);

    const assignPct = m.totalAssign > 0 ? Math.round((m.completedAssign / m.totalAssign) * 100) : 0;

    mount.innerHTML =
      '<section class="welcome-banner">' +
        '<div>' +
          '<span class="eyebrow">Academic Intelligence Overview</span>' +
          '<h2>' + getGreeting() + ', ' + esc(name) + '!</h2>' +
          '<p>' + (metaParts.length ? esc(metaParts.join(' • ')) : 'Complete your academic profile to personalize every semester card.') + '</p>' +
          '<div class="welcome-actions">' +
            '<button type="button" class="btn btn-ivory btn-sm" data-nav="wallet" data-web-transition="true">Open My Wallet →</button>' +
            '<button type="button" class="btn btn-outline-light btn-sm" id="dashContinueStudyingBtn">Continue Studying</button>' +
            (!p.onboarded ? '<button type="button" class="btn btn-outline-light btn-sm" data-nav="onboarding">Complete Profile</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="mini-wallet-card" data-nav="wallet" data-web-transition="true" role="button" tabindex="0">' +
          '<div style="display:flex;justify-content:space-between;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:var(--champagne);">' +
            '<span>Degree Wallet</span><span>Sem ' + esc(p.currentSemester || 1) + '/' + esc(window.SW.getProgramLength()) + '</span>' +
          '</div>' +
          '<div>' +
            '<div style="font-family:var(--font-display);font-size:20px;letter-spacing:0.05em;">' + esc((p.degree || 'YOUR DEGREE').toUpperCase()) + '</div>' +
            '<div style="font-size:11.5px;color:var(--champagne);">' + window.SW.plural(d.subjects.length, 'subject') + ' • ' + window.SW.plural(m.libCount + m.personalCount, 'file') + '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="grid-4" style="margin-bottom:22px;">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><div><div class="kpi-label">Attendance</div><div class="kpi-value">' + (m.attendancePct === null ? '—' : m.attendancePct.toFixed(1) + '%') + '</div></div>' +
          renderAttendanceRing(m.attendancePct, d.minAttendance || 75) + '</div>' +
          '<div class="kpi-meta">' + (m.totalConducted > 0 ? (m.totalAttended + '/' + m.totalConducted + ' classes • Min ' + (d.minAttendance || 75) + '%') : 'No classes recorded yet') + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top"><div><div class="kpi-label">Current CGPA</div><div class="kpi-value">' + (m.cgpa === null ? '—' : m.cgpa.toFixed(2)) + '</div></div>' +
          '<span class="badge ' + (m.cgpa !== null && m.cgpa >= (window.SW.prefs.targetCgpa || 8.5) ? 'badge-ok' : '') + '">' + (m.semTrend.length ? m.semTrend.length + ' Sem' : 'Empty') + '</span></div>' +
          '<div class="kpi-meta">' + (m.cgpa !== null ? 'Target: ' + Number(window.SW.prefs.targetCgpa || 8.5).toFixed(2) : 'Add graded subjects to compute') + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top"><div><div class="kpi-label">Assignments</div><div class="kpi-value">' + m.pendingAssign + '</div></div>' +
          '<span class="badge ' + (m.pendingAssign > 0 ? 'badge-warn' : 'badge-ok') + '">' + (m.totalAssign ? assignPct + '% Done' : '0 Total') + '</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + assignPct + '%;"></div></div>' +
          '<div class="kpi-meta">' + (m.totalAssign ? (m.completedAssign + ' completed • ' + m.pendingAssign + ' pending') : 'No assignments added yet') + '</div>' +
        '</div>' +

        '<div class="kpi-card">' +
          '<div class="kpi-top"><div><div class="kpi-label">Resources</div><div class="kpi-value">' + (m.libCount + m.personalCount) + '</div></div>' +
          '<span class="badge">' + m.downloads + ' DL</span></div>' +
          '<div class="kpi-meta">' + m.libCount + ' library • ' + m.personalCount + ' personal vault</div>' +
        '</div>' +
      '</section>' +

      '<section class="grid-asymmetric" style="margin-bottom:22px;">' +
        '<div class="card">' +
          '<div class="card-head"><h3>Academic Performance Trend</h3><button type="button" class="btn btn-outline btn-sm" data-nav="calculator">Open Calculator</button></div>' +
          '<div class="chart-box" style="height:185px;"><canvas id="dashCgpaCanvas"></canvas></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-head"><h3>Quick Actions</h3></div>' +
          '<div class="quick-actions">' +
            '<button type="button" class="quick-action-btn" data-nav="attendance"><svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Mark Attendance</button>' +
            '<button type="button" class="quick-action-btn" data-nav="library"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>Upload Notes</button>' +
            '<button type="button" class="quick-action-btn" id="dashAddAssignBtn"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add Assignment</button>' +
            '<button type="button" class="quick-action-btn" data-nav="exam"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg>Exam Mode</button>' +
            '<button type="button" class="quick-action-btn" data-nav="lab"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 001.3 2h13.4a1.5 1.5 0 001.3-2L14 9V3"/></svg>Lab Record</button>' +
            '<button type="button" class="quick-action-btn" data-nav="pdftools"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/></svg>Print Studio</button>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="grid-3">' +
        '<div class="card">' +
          '<div class="card-head"><h3>Today\'s Timetable</h3><span class="badge">' + esc(todayDay) + '</span></div>' +
          (todayClasses.length
            ? '<div class="item-list">' + todayClasses.map((t) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(t.subject) + '</strong><span>' + esc(t.start) + (t.end ? ' – ' + esc(t.end) : '') + (t.room ? ' • ' + esc(t.room) : '') + '</span></div></div>').join('') + '</div>'
            : '<div class="empty-state" style="padding:22px;"><p style="margin-bottom:10px;">No classes scheduled for ' + esc(todayDay) + '.</p><button type="button" class="btn btn-outline btn-sm" data-nav="calendar">Add Timetable</button></div>') +
        '</div>' +

        '<div class="card">' +
          '<div class="card-head"><h3>Upcoming Deadlines</h3><button type="button" class="btn btn-ghost btn-sm" data-nav="assignments">View All</button></div>' +
          (deadlines.length
            ? '<div class="item-list">' + deadlines.map((a) => {
                const du = window.SW.daysUntil(a.dueDate);
                return '<div class="item-row"><div class="item-row-main"><strong>' + esc(a.title) + '</strong><span>' + esc(a.subject || 'General') + ' • ' + window.SW.formatDate(a.dueDate) + '</span></div><span class="badge ' + (du !== null && du <= 2 ? 'badge-danger' : 'badge-warn') + '">' + (du === null ? 'Due' : (du < 0 ? 'Overdue' : (du === 0 ? 'Today' : du + 'd'))) + '</span></div>';
              }).join('') + '</div>'
            : '<div class="empty-state" style="padding:22px;"><p style="margin-bottom:10px;">All clear — no pending assignment deadlines.</p><button type="button" class="btn btn-outline btn-sm" data-nav="assignments">Add Task</button></div>') +
        '</div>' +

        '<div class="card">' +
          '<div class="card-head"><h3>Recently Opened</h3><button type="button" class="btn btn-ghost btn-sm" data-nav="library">Library</button></div>' +
          (recentDocs.length
            ? '<div class="item-list">' + recentDocs.map((r) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(r.title) + '</strong><span>' + esc(r.subject || r.type) + ' • Sem ' + esc(r.semester || '-') + '</span></div><button type="button" class="btn btn-outline btn-sm" data-nav="' + (r.scope === 'personal' ? 'documents' : 'library') + '">Open</button></div>').join('') + '</div>'
            : '<div class="empty-state" style="padding:22px;"><p style="margin-bottom:10px;">Open or upload a document to resume quickly here.</p><button type="button" class="btn btn-outline btn-sm" data-nav="library">Upload File</button></div>') +
        '</div>' +
      '</section>';

    setTimeout(() => drawMiniCgpaChart(mount.querySelector('#dashCgpaCanvas'), m.semTrend), 30);

    // Single-click Add Assignment directly opens creation modal
    mount.querySelector('#dashAddAssignBtn')?.addEventListener('click', () => {
      if (window.SW_Assignments && typeof window.SW_Assignments.openAddModal === 'function') {
        window.SW_Assignments.openAddModal(() => render(mount));
      } else {
        window.SW_Nav.go('assignments', false);
      }
    });

    // Smart Continue Studying resumes last opened resource or guides empty history
    mount.querySelector('#dashContinueStudyingBtn')?.addEventListener('click', () => {
      if (recentDocs.length) {
        const last = recentDocs[0];
        window.SW_Nav.go(last.scope === 'personal' ? 'documents' : 'library', false);
        window.SW.toast('Resuming: ' + last.title, 'ok');
      } else {
        window.SW.toast('No recent study history yet. Open or upload a resource in Academic Library.', 'warn');
        window.SW_Nav.go('library', false);
      }
    });
  }

  function renderNotifications(mount) {
    const list = window.SW.data.notifications || [];
    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Notifications &amp; Badges</h2><p>Stay on top of attendance alerts, fulfilled requests, and your Academic Inheritance badges.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="markAllReadBtn">Mark All Read</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="clearNotifsBtn">Clear All</button>' +
        '</div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:22px;">' +
        '<div class="card-head"><h3>Activity Alerts</h3><span class="badge">' + list.filter((n) => !n.read).length + ' unread</span></div>' +
        (list.length
          ? '<div class="item-list">' + list.map((n) =>
              '<div class="item-row" style="' + (n.read ? 'opacity:0.7;' : 'border-left:4px solid var(--burgundy);') + '">' +
                '<div class="item-row-main"><strong>' + window.SW.esc(n.title) + '</strong><span>' + window.SW.esc(n.message) + ' • ' + window.SW.formatDate(n.ts) + '</span></div>' +
                (!n.read ? '<button type="button" class="btn btn-outline btn-sm" data-read-notif="' + window.SW.esc(n.id) + '">Read</button>' : '<span class="badge">Seen</span>') +
              '</div>').join('') + '</div>'
          : '<div class="empty-state"><h4>No notifications yet</h4><p>Low attendance reminders, deadline alerts, and request updates will appear here.</p></div>') +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3>Contribution &amp; Achievement Badges</h3><span class="badge">' + (window.SW.data.contributions || []).length + ' Contributions</span></div>' +
        '<div class="badge-grid">' + renderBadgesList() + '</div>' +
      '</div>';

    mount.querySelector('#markAllReadBtn')?.addEventListener('click', () => {
      window.SW.data.notifications.forEach((n) => { n.read = true; });
      window.SW.save();
      renderNotifications(mount);
    });
    mount.querySelector('#clearNotifsBtn')?.addEventListener('click', () => {
      window.SW.confirmDialog('Clear notifications?', 'Remove all saved notification messages?', () => {
        window.SW.data.notifications = [];
        window.SW.save();
        renderNotifications(mount);
      }, 'Clear');
    });
    mount.querySelectorAll('[data-read-notif]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-read-notif');
        const item = window.SW.data.notifications.find((n) => n.id === id);
        if (item) { item.read = true; window.SW.save(); renderNotifications(mount); }
      });
    });
  }

  function renderSettings(mount) {
    const p = window.SW.data.profile;
    const cc = window.SW.data.cloudConfig || {};
    const prefs = window.SW.prefs;
    const esc = window.SW.esc;

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Settings &amp; Storage Backup</h2><p>Manage profile preferences, animations, local storage usage, and JSON backups.</p></div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-nav="onboarding">Edit Academic Profile</button>' +
      '</div>' +

      '<div class="grid-2" style="margin-bottom:20px;">' +
        '<div class="card">' +
          '<div class="card-head"><h3>Appearance &amp; Experience</h3></div>' +
          '<div style="display:flex;flex-direction:column;gap:14px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;"><div><strong>Theme Mode</strong><div class="field-hint">Switch between Warm Ivory (Light) and Deep Burgundy (Dark).</div></div><button type="button" class="btn btn-outline btn-sm" id="setThemeBtn">' + (prefs.theme === 'dark' ? 'Switch to Light' : 'Switch to Dark') + '</button></div>' +
            '<label class="checkbox-label"><input type="checkbox" id="setAnimCheck" ' + (prefs.animationsEnabled ? 'checked' : '') + '> Enable web-shooting page transitions</label>' +
            '<label class="checkbox-label"><input type="checkbox" id="setCursorCheck" ' + (prefs.webCursorEnabled ? 'checked' : '') + '> Enable subtle web-thread cursor effect (desktop)</label>' +
            '<label class="checkbox-label"><input type="checkbox" id="setSharedCheck" ' + (prefs.sharedDeviceMode ? 'checked' : '') + '> Shared-device mode (do not persist login)</label>' +
            '<div class="form-grid">' +
              '<div class="field"><label for="setMinAtt">Min Attendance (%)</label><input id="setMinAtt" type="number" min="1" max="100" class="input" value="' + esc(window.SW.data.minAttendance || 75) + '"></div>' +
              '<div class="field"><label for="setProgLen">Total Semesters</label><select id="setProgLen" class="select">' + [4, 6, 8, 10].map((n) => '<option value="' + n + '" ' + (Number(p.programLength) === n ? 'selected' : '') + '>' + n + ' Semesters</option>').join('') + '</select></div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="savePrefsBtn" style="align-self:flex-start;">Save Preferences</button>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-head"><h3>Local Storage &amp; Backup</h3></div>' +
          '<p class="field-hint" style="margin-bottom:14px;">Data is stored locally in LocalStorage and IndexedDB. Under <code>file://</code>, browsers may clear storage during privacy resets — export backups regularly.</p>' +
          '<div id="storageStatsBox" class="item-row" style="margin-bottom:14px;"><div class="item-row-main"><strong>Calculating storage usage...</strong><span>Checking LocalStorage and IndexedDB</span></div></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="exportBackupBtn">Export JSON Backup</button>' +
            '<label class="btn btn-outline btn-sm" style="cursor:pointer;">Import Backup<input type="file" id="importBackupInput" accept="application/json" hidden></label>' +
            '<button type="button" class="btn btn-outline btn-sm" id="revokeSessionsBtn">Revoke Sessions</button>' +
          '</div>' +
          '<button type="button" class="btn btn-danger btn-sm" id="resetAllDataBtn">Reset All Local Data</button>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px;">' +
        '<div class="card-head"><h3>Cloud Synchronization Diagnostics</h3><button type="button" class="btn btn-outline btn-sm" id="syncRetryBtn">Retry Sync Now</button></div>' +
        '<div id="syncDiagBox" class="item-row">' +
          '<div class="item-row-main">' +
            '<strong>' + (window.SW_Cloud && window.SW_Cloud.isConfigured() ? (navigator.onLine === false ? 'Offline (Changes queued locally)' : (window.SW_Cloud.getUser() ? 'Signed in — Ready to Sync' : 'Not signed in to cloud account')) : 'Local Mode (Cloud not configured)') + '</strong>' +
            '<span>Status: ' + esc(window.SW_Sync ? window.SW_Sync.getStatus() : 'Offline') +
              ' • Queued changes: ' + (window.SW_Sync ? window.SW_Sync.getQueueCount() : 0) +
              (window.SW_Sync && window.SW_Sync.getLastSyncAt() ? ' • Last confirmed: ' + window.SW.formatDate(window.SW_Sync.getLastSyncAt()) : ' • No confirmed sync yet') +
            '</span>' +
          '</div>' +
        '</div>' +
        '<p class="field-hint" style="margin-top:8px;">Offline edits are queued automatically and retried once connectivity returns. Unsynchronized local records are never deleted.</p>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3>Recent Sessions</h3></div>' +
        ((window.SW.data.sessionsLog || []).length
          ? '<div class="item-list">' + window.SW.data.sessionsLog.map((s) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(s.label) + '</strong><span>' + window.SW.formatDate(s.createdAt) + '</span></div><span class="badge ' + (s.active ? 'badge-ok' : '') + '">' + (s.active ? 'Active' : 'Ended') + '</span></div>').join('') + '</div>'
          : '<p class="field-hint">No session logs recorded yet.</p>') +
      '</div>';

    window.SW.getStorageStats().then((st) => {
      const box = mount.querySelector('#storageStatsBox');
      if (box) {
        box.innerHTML = '<div class="item-row-main"><strong>' + window.SW.formatBytes(st.totalBytes) + ' Used Locally</strong><span>Records: ' + window.SW.formatBytes(st.localStorageBytes) + ' • IndexedDB Files (' + st.filesCount + '): ' + window.SW.formatBytes(st.indexedDBBytes) + '</span></div>';
      }
    });

    mount.querySelector('#setThemeBtn').addEventListener('click', () => {
      window.SW_Nav.toggleTheme();
      renderSettings(mount);
    });
    mount.querySelector('#savePrefsBtn').addEventListener('click', () => {
      prefs.animationsEnabled = mount.querySelector('#setAnimCheck').checked;
      prefs.webCursorEnabled = mount.querySelector('#setCursorCheck').checked;
      prefs.sharedDeviceMode = mount.querySelector('#setSharedCheck').checked;
      window.SW.data.minAttendance = Math.max(1, Math.min(100, Number(mount.querySelector('#setMinAtt').value) || 75));
      window.SW.data.profile.programLength = Number(mount.querySelector('#setProgLen').value) || 8;
      window.SW.savePrefs();
      window.SW.save();
      if (window.SW_Anim) window.SW_Anim.setCursorTrail(prefs.webCursorEnabled);
      window.SW.toast('Preferences saved.', 'ok');
    });
    mount.querySelector('#exportBackupBtn').addEventListener('click', () => window.SW.exportBackup());
    mount.querySelector('#importBackupInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const inc = parsed.data || parsed;
          if (!inc || typeof inc !== 'object' || !inc.profile) {
            throw new Error('Incompatible or corrupted backup JSON file.');
          }
          const summary = [
            window.SW.plural((inc.subjects || []).length, 'subject'),
            window.SW.plural((inc.assignments || []).length, 'assignment'),
            window.SW.plural((inc.labs || []).length, 'lab record'),
            window.SW.plural((inc.resources || []).length, 'resource metadata entry'),
            window.SW.plural((inc.events || []).length, 'calendar event')
          ].join(' • ');
          window.SW.openModal('Validate & Restore Backup',
            '<p style="font-size:14px;color:var(--text-secondary);margin-bottom:10px;">Backup integrity check passed. Detected contents:</p>' +
            '<div class="item-row" style="margin-bottom:14px;"><div class="item-row-main"><strong>' + esc(inc.profile.name || 'Unnamed Profile') + '</strong><span>' + esc(summary) + '</span></div></div>' +
            '<p class="field-hint" style="margin-bottom:12px;">A recovery snapshot of your current data will be saved locally before replacing records. Passwords and tokens are excluded.</p>' +
            '<div class="modal-footer">' +
              '<button type="button" class="btn btn-outline" id="bkCancelBtn">Cancel</button>' +
              '<button type="button" class="btn btn-outline" id="bkMergeBtn">Merge Into Current</button>' +
              '<button type="button" class="btn btn-danger" id="bkReplaceBtn">Replace Current Data</button>' +
            '</div>',
            { onMount: (root, close) => {
              root.querySelector('#bkCancelBtn').onclick = close;
              root.querySelector('#bkMergeBtn').onclick = () => {
                const mergeArr = (dst, src) => {
                  const ids = new Set((dst || []).map((x) => x.id));
                  (src || []).forEach((x) => { if (!ids.has(x.id)) dst.push(x); });
                };
                ['subjects','assignments','labs','resources','requests','exams','flashcards','questions','projects','timetable','events','notifications'].forEach((k) => {
                  if (!Array.isArray(window.SW.data[k])) window.SW.data[k] = [];
                  mergeArr(window.SW.data[k], inc[k]);
                });
                window.SW.save();
                close();
                window.SW.toast('Backup merged safely without overwriting existing records.', 'ok');
                renderSettings(mount);
              };
              root.querySelector('#bkReplaceBtn').onclick = async () => {
                // Save automatic recovery snapshot before destructive replace
                window.SW.safeSet('semester_wallet_v2_pre_restore_snapshot', window.SW.data);
                await window.SW.importBackup(file);
                window.SW_Nav.applyTheme(window.SW.prefs.theme);
                close();
                window.SW.toast('Backup restored (previous state saved as recovery snapshot).', 'ok');
                renderSettings(mount);
              };
            }});
        } catch (err) {
          window.SW.toast(err.message || 'Corrupted or invalid backup file.', 'danger');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    mount.querySelector('#syncRetryBtn')?.addEventListener('click', async () => {
      if (!window.SW_Sync || !window.SW_Cloud || !window.SW_Cloud.getUser()) {
        window.SW.toast('Sign in to a cloud account to synchronize with Supabase.', 'warn');
        return;
      }
      await window.SW_Sync.flushQueue();
      const ok = await window.SW_Sync.pullStudentData();
      window.SW.toast(ok ? 'Cloud synchronization completed.' : 'Sync failed — check your connection and try again.', ok ? 'ok' : 'warn');
      renderSettings(mount);
    });
    mount.querySelector('#revokeSessionsBtn').addEventListener('click', () => {
      window.SW.confirmDialog('Revoke all sessions?', 'You will be signed out of this browser and returned to Sign In.', () => {
        window.SW_Auth.revokeAllSessions();
      }, 'Revoke');
    });
    mount.querySelector('#resetAllDataBtn').addEventListener('click', () => {
      window.SW.confirmDialog('Reset all local data?', 'This permanently deletes all subjects, notes, files, labs, assignments, and settings stored in this browser. Export a JSON backup first!', async () => {
        await window.SW.resetAll();
        renderSettings(mount);
      }, 'Delete Everything');
    });
  }

  window.SW_Dashboard = {
    render: render,
    renderNotifications: renderNotifications,
    renderSettings: renderSettings,
    computeMetrics: computeMetrics
  };
})();
