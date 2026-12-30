/* ============================================================
   SEMESTER WALLET 2.0 — ATTENDANCE MANAGEMENT
   Exact required-class recovery & safe-skip projection math,
   handles 65%–100% targets (including mathematically impossible
   100% recovery once a class is missed), strict integer checks,
   singular/plural grammar, responsive Canvas bar chart.
   ============================================================ */

(function () {
  'use strict';

  function calcProjection(attended, conducted, minPct) {
    const a = Number(attended);
    const c = Number(conducted);
    const rawMin = Number(minPct);

    if (!Number.isFinite(rawMin) || rawMin <= 0 || rawMin > 100) {
      return { pct: null, status: 'invalid', text: 'Minimum attendance must be between 1% and 100%.' };
    }
    if (!Number.isInteger(c) || c < 0 || !Number.isInteger(a) || a < 0 || a > c) {
      return { pct: null, status: 'invalid', text: 'Invalid class counts (must be whole numbers with attended ≤ conducted).' };
    }
    if (c === 0) {
      return { pct: null, status: 'empty', text: 'No classes recorded yet' };
    }

    const req = rawMin / 100;
    const pct = (a / c) * 100;

    // Exact 100% target edge case (no division by zero!)
    if (rawMin === 100) {
      if (a === c) {
        return { pct: 100, status: 'ok', canSkip: 0, need: 0, text: 'On track at 100% — cannot miss any class.' };
      }
      return {
        pct: pct,
        status: 'impossible',
        canSkip: 0,
        need: null,
        text: 'Mathematically impossible to reach 100% after missing ' + (c - a) + ' ' + ((c - a) === 1 ? 'class' : 'classes') + '.'
      };
    }

    if (a / c >= req - 1e-12) {
      const canSkip = Math.max(0, Math.floor(a / req - c + 1e-9));
      return {
        pct: pct,
        status: 'ok',
        canSkip: canSkip,
        need: 0,
        text: canSkip > 0
          ? 'Safe: can miss up to ' + canSkip + ' ' + (canSkip === 1 ? 'class' : 'classes')
          : 'On track — attend the next class to stay above ' + rawMin + '%'
      };
    }

    const need = Math.max(1, Math.ceil((req * c - a) / (1 - req) - 1e-9));
    return {
      pct: pct,
      status: 'danger',
      canSkip: 0,
      need: need,
      text: 'Attend the next ' + need + ' consecutive ' + (need === 1 ? 'class' : 'classes') + ' to reach ' + rawMin + '%'
    };
  }

  function logHistory(subj, status) {
    if (!subj.monthlyHistory) subj.monthlyHistory = [];
    subj.monthlyHistory.unshift({ id: window.SW.uid('att'), date: window.SW.todayISO(), status: status });
    subj.monthlyHistory = subj.monthlyHistory.slice(0, 90);
  }

  function drawChart(canvas, subjects, minPct) {
    if (!canvas || !canvas.parentElement) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = Math.max(240, canvas.parentElement.clientWidth || 320);
    const h = canvas.height = 220;
    ctx.clearRect(0, 0, w, h);

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textCol = isDark ? '#FFF0DC' : '#45060D';

    if (!subjects.length) {
      ctx.fillStyle = isDark ? '#E8D5B7' : '#845458';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      window.SW.drawWrappedCanvasText(
        ctx,
        'Add subjects to view your attendance comparison chart.',
        w / 2, h / 2, Math.max(160, w - 36), 18
      );
      return;
    }

    const padL = 36, padB = 34, padT = 18, padR = 14;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const reqY = padT + plotH * (1 - minPct / 100);
    ctx.strokeStyle = '#A61020';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, reqY);
    ctx.lineTo(w - padR, reqY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#A61020';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Min ' + minPct + '%', padL + 4, Math.max(12, reqY - 4));

    const barGap = subjects.length > 6 ? 6 : 12;
    const barW = Math.min(48, Math.max(14, (plotW - barGap * (subjects.length + 1)) / subjects.length));
    const totalW = subjects.length * barW + (subjects.length - 1) * barGap;
    const startX = padL + (plotW - totalW) / 2;

    subjects.forEach((s, i) => {
      const pct = s.conducted > 0 ? Math.min(100, (s.attended / s.conducted) * 100) : 0;
      const bh = (pct / 100) * plotH;
      const x = startX + i * (barW + barGap);
      const y = padT + plotH - bh;
      ctx.fillStyle = pct >= minPct ? (isDark ? '#E8D5B7' : '#790B13') : '#A61020';
      ctx.fillRect(x, y, barW, bh);
      ctx.fillStyle = textCol;
      ctx.font = '10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(pct) + '%', x + barW / 2, Math.max(padT + 10, y - 5));
      const label = (s.code || s.name).slice(0, subjects.length > 6 ? 4 : 7);
      ctx.fillText(label, x + barW / 2, h - 12);
    });
  }

  function render(mount) {
    const d = window.SW.data;
    const esc = window.SW.esc;
    const plural = window.SW.plural;
    const minPct = Number(d.minAttendance) || 75;
    const subjects = d.subjects || [];
    const totalC = subjects.reduce((a, s) => a + (Number(s.conducted) || 0), 0);
    const totalA = subjects.reduce((a, s) => a + (Number(s.attended) || 0), 0);
    const overall = calcProjection(totalA, totalC, minPct);

    const todayDay = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayClasses = (d.timetable || []).filter((t) => (t.day || '').toLowerCase() === todayDay.toLowerCase());
    const belowCount = subjects.filter((s) => s.conducted > 0 && (s.attended / s.conducted) * 100 < minPct).length;

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Attendance Manager</h2><p>Track conducted, attended, missed classes, recovery requirements, and projections.</p></div>' +
        '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">' +
          '<label style="font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;">Min % <input id="attMinInput" type="number" min="1" max="100" step="1" class="input" style="width:76px;padding:7px 10px;" value="' + minPct + '"></label>' +
          '<button type="button" class="btn btn-primary btn-sm" id="attAddSubjectBtn">+ Add Subject</button>' +
        '</div>' +
      '</div>' +

      '<div class="grid-3" style="margin-bottom:22px;">' +
        '<div class="kpi-card"><div class="kpi-label">Overall Attendance</div><div class="kpi-value">' + (overall.pct === null ? '—' : overall.pct.toFixed(1) + '%') + '</div><div class="kpi-meta">' + esc(overall.text) + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Total Classes</div><div class="kpi-value">' + totalA + ' / ' + totalC + '</div><div class="kpi-meta">' + (totalC - totalA) + ' missed across ' + plural(subjects.length, 'subject') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Low-Attendance Alerts</div><div class="kpi-value">' + belowCount + '</div><div class="kpi-meta">' + plural(belowCount, 'subject') + ' currently below ' + minPct + '%</div></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:22px;">' +
        '<div class="card-head"><h3>Subject-Wise Comparison</h3><span class="badge">Target ' + minPct + '%</span></div>' +
        '<div class="chart-box"><canvas id="attChartCanvas"></canvas></div>' +
      '</div>' +

      (todayClasses.length
        ? '<div class="card" style="margin-bottom:22px;"><div class="card-head"><h3>Quick Mark — Today (' + esc(todayDay) + ')</h3></div><div class="item-list">' +
          todayClasses.map((t) => {
            const match = subjects.find((s) => s.name.toLowerCase() === String(t.subject || '').toLowerCase());
            return '<div class="item-row"><div class="item-row-main"><strong>' + esc(t.subject) + '</strong><span>' + esc(t.start) + '</span></div>' +
              (match ? '<div style="display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-mark-p="' + esc(match.id) + '">Present</button><button type="button" class="btn btn-outline btn-sm" data-mark-a="' + esc(match.id) + '">Absent</button></div>' : '<span class="field-hint">Match subject name in Wallet</span>') + '</div>';
          }).join('') + '</div></div>'
        : '') +

      '<div class="card">' +
        '<div class="card-head"><h3>All Subjects</h3></div>' +
        (subjects.length
          ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Attended</th><th>Missed</th><th>%</th><th>Projection</th><th>Quick Mark</th><th>Manage</th></tr></thead><tbody>' +
            subjects.map((s) => {
              const proj = calcProjection(s.attended || 0, s.conducted || 0, minPct);
              const badgeCls = proj.status === 'danger' || proj.status === 'impossible' ? 'badge-danger' : (proj.status === 'ok' ? 'badge-ok' : '');
              return '<tr>' +
                '<td><strong>' + esc(s.name) + '</strong><div class="field-hint">Sem ' + esc(s.semester) + (s.code ? ' • ' + esc(s.code) : '') + '</div></td>' +
                '<td>' + (s.attended || 0) + ' / ' + (s.conducted || 0) + '</td>' +
                '<td>' + ((s.conducted || 0) - (s.attended || 0)) + '</td>' +
                '<td><span class="badge ' + badgeCls + '">' + (proj.pct === null ? '—' : proj.pct.toFixed(1) + '%') + '</span></td>' +
                '<td style="font-size:12.5px;max-width:230px;">' + esc(proj.text) + '</td>' +
                '<td><div style="display:flex;gap:5px;"><button type="button" class="btn btn-primary btn-sm" data-mark-p="' + esc(s.id) + '">+P</button><button type="button" class="btn btn-outline btn-sm" data-mark-a="' + esc(s.id) + '">+A</button></div></td>' +
                '<td><button type="button" class="btn btn-ghost btn-sm" data-edit-att="' + esc(s.id) + '">Edit</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-att="' + esc(s.id) + '">Del</button></td>' +
              '</tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="empty-state"><h4>No subjects yet</h4><p>Add your semester subjects to start recording daily attendance and projections.</p><button type="button" class="btn btn-primary btn-sm" id="attEmptyAddBtn">Add First Subject</button></div>') +
      '</div>';

    setTimeout(() => drawChart(mount.querySelector('#attChartCanvas'), subjects, minPct), 30);

    mount.querySelector('#attMinInput').addEventListener('change', (e) => {
      const val = Number(e.target.value);
      if (!Number.isFinite(val) || val < 1 || val > 100) {
        window.SW.toast('Minimum attendance target must be between 1% and 100%.', 'warn');
        e.target.value = minPct;
        return;
      }
      window.SW.data.minAttendance = val;
      window.SW.save();
      render(mount);
    });
    const addFn = () => window.SW_Wallet.openSubjectModal(Number(d.profile.currentSemester) || 1, null, () => render(mount));
    mount.querySelector('#attAddSubjectBtn').onclick = addFn;
    mount.querySelector('#attEmptyAddBtn')?.addEventListener('click', addFn);

    mount.querySelectorAll('[data-mark-p]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = window.SW.data.subjects.find((x) => x.id === btn.getAttribute('data-mark-p'));
        if (!s) return;
        s.conducted = (Number(s.conducted) || 0) + 1;
        s.attended = (Number(s.attended) || 0) + 1;
        logHistory(s, 'Present');
        window.SW.save();
        render(mount);
      });
    });

    mount.querySelectorAll('[data-mark-a]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = window.SW.data.subjects.find((x) => x.id === btn.getAttribute('data-mark-a'));
        if (!s) return;
        s.conducted = (Number(s.conducted) || 0) + 1;
        logHistory(s, 'Absent');
        const newPct = (s.attended / s.conducted) * 100;
        if (newPct < minPct) {
          window.SW.addNotification('Low Attendance Alert', s.name + ' dropped to ' + newPct.toFixed(1) + '% (below ' + minPct + '%).', 'warn');
        }
        window.SW.save();
        render(mount);
      });
    });

    mount.querySelectorAll('[data-edit-att]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = window.SW.data.subjects.find((x) => x.id === btn.getAttribute('data-edit-att'));
        if (!s) return;
        window.SW.openModal('Edit Attendance — ' + s.name,
          '<form id="attEditForm" class="form-grid" novalidate>' +
            '<div class="field"><label for="aeC">Classes Conducted (whole number)</label><input id="aeC" type="number" min="0" step="1" class="input" value="' + (s.conducted || 0) + '"></div>' +
            '<div class="field"><label for="aeA">Classes Attended (0 to conducted)</label><input id="aeA" type="number" min="0" step="1" class="input" value="' + (s.attended || 0) + '"></div>' +
            '<div id="aeErr" class="field-error col-span-full" hidden></div>' +
            '<div class="col-span-full"><strong>Recent Entries (' + (s.monthlyHistory || []).length + ')</strong>' +
              ((s.monthlyHistory || []).length
                ? '<div class="item-list" style="max-height:160px;overflow-y:auto;margin-top:8px;">' + s.monthlyHistory.slice(0, 10).map((h) => '<div class="item-row" style="padding:7px 10px;"><span>' + esc(h.date) + '</span><span class="badge ' + (h.status === 'Present' ? 'badge-ok' : 'badge-danger') + '">' + esc(h.status) + '</span></div>').join('') + '</div>'
                : '<p class="field-hint">No logged entries yet.</p>') +
            '</div>' +
            '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="aeCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>' +
          '</form>',
          {
            onMount: (root, close) => {
              root.querySelector('#aeCancel').onclick = close;
              root.querySelector('#attEditForm').addEventListener('submit', (e) => {
                e.preventDefault();
                const err = root.querySelector('#aeErr');
                const c = Number(root.querySelector('#aeC').value);
                const a = Number(root.querySelector('#aeA').value);
                if (!Number.isInteger(c) || c < 0 || !Number.isInteger(a) || a < 0) {
                  err.textContent = 'Class counts must be non-negative whole numbers.';
                  err.hidden = false;
                  return;
                }
                if (a > c) {
                  err.textContent = 'Attended classes cannot exceed classes conducted.';
                  err.hidden = false;
                  return;
                }
                s.conducted = c;
                s.attended = a;
                window.SW.save();
                close();
                render(mount);
              });
            }
          }
        );
      });
    });

    mount.querySelectorAll('[data-del-att]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-att');
        window.SW.confirmDialog('Remove subject?', 'Remove this subject and its attendance history?', () => {
          window.SW.data.subjects = window.SW.data.subjects.filter((x) => x.id !== id);
          window.SW.save();
          render(mount);
        }, 'Remove');
      });
    });
  }

  window.SW_Attendance = {
    render: render,
    calcProjection: calcProjection
  };
})();
