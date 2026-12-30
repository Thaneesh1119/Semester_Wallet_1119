/* ============================================================
   SEMESTER WALLET 2.0 — SGPA & CGPA CALCULATOR
   Strict numerical validation (no silent default substitution),
   exact credit-weighted math, custom grading scales, backlog
   manager, impossible/achieved target handling & printable report.
   ============================================================ */

(function () {
  'use strict';

  function getMaxScalePoint(scale) {
    const pts = (scale || [])
      .map((g) => Number(g.points))
      .filter((n) => Number.isFinite(n) && n >= 0);
    return pts.length ? Math.max(...pts) : 10;
  }

  function computeBySemester(subjects) {
    const map = {};
    let totalWeighted = 0;
    let totalCredits = 0;
    const backlogs = [];
    (subjects || []).forEach((s) => {
      if (s.isBacklog || s.grade === 'F') backlogs.push(s);
      const sem = Number.isInteger(Number(s.semester)) && Number(s.semester) >= 1 ? Number(s.semester) : 1;
      if (!map[sem]) map[sem] = { sem, w: 0, c: 0, subjects: [] };
      map[sem].subjects.push(s);

      const crRaw = s.credits;
      const gpRaw = s.gradePoint;
      const cr = crRaw === '' || crRaw === null || crRaw === undefined ? NaN : Number(crRaw);
      const gp = gpRaw === '' || gpRaw === null || gpRaw === undefined ? NaN : Number(gpRaw);
      // Only include valid graded subjects with positive credits and finite non-negative grade points
      if (Number.isFinite(cr) && cr > 0 && Number.isFinite(gp) && gp >= 0) {
        map[sem].w += cr * gp;
        map[sem].c += cr;
        totalWeighted += cr * gp;
        totalCredits += cr;
      }
    });

    const list = Object.keys(map).map(Number).sort((a, b) => a - b).map((k) => {
      const m = map[k];
      return { sem: k, credits: m.c, weighted: m.w, sgpa: m.c > 0 ? m.w / m.c : null, subjects: m.subjects };
    });
    return {
      semesters: list,
      cgpa: totalCredits > 0 ? totalWeighted / totalCredits : null,
      totalCredits: totalCredits,
      totalWeighted: totalWeighted,
      backlogs: backlogs
    };
  }

  /* Pure validated target calculation (exposed for unit tests too) */
  function calculateTargetPlan(rawTarget, rawRemaining, stats, maxScale) {
    const tgtStr = String(rawTarget == null ? '' : rawTarget).trim();
    const remStr = String(rawRemaining == null ? '' : rawRemaining).trim();

    if (tgtStr === '') return { valid: false, error: 'Please enter a target CGPA.' };
    if (remStr === '') return { valid: false, error: 'Please enter remaining credits.' };

    const target = Number(tgtStr);
    const remaining = Number(remStr);

    if (!Number.isFinite(target)) return { valid: false, error: 'Target CGPA must be a valid finite number.' };
    if (target <= 0) return { valid: false, error: 'Target CGPA must be greater than 0.' };
    if (target > maxScale) return { valid: false, error: 'Target CGPA cannot exceed the maximum grading scale (' + maxScale + ').' };

    if (!Number.isFinite(remaining)) return { valid: false, error: 'Remaining credits must be a valid finite number.' };
    if (remaining <= 0) return { valid: false, error: 'Remaining credits must be greater than 0.' };

    const existingW = Number(stats.totalWeighted) || 0;
    const existingC = Number(stats.totalCredits) || 0;
    const finalCredits = existingC + remaining;
    const required = (target * finalCredits - existingW) / remaining;
    const maxAchievable = (existingW + remaining * maxScale) / finalCredits;

    if (!Number.isFinite(required)) {
      return { valid: false, error: 'Unable to calculate with the provided values.' };
    }

    if (required > maxScale + 1e-9) {
      return {
        valid: true,
        kind: 'impossible',
        required: required,
        maxAchievable: maxAchievable,
        message: 'Required average SGPA is ' + required.toFixed(2) + ', which exceeds the ' + maxScale + ' grading scale. Maximum achievable CGPA with ' + remaining + ' remaining ' + (remaining === 1 ? 'credit' : 'credits') + ' is ' + maxAchievable.toFixed(2) + '.'
      };
    }

    if (required <= 0) {
      return {
        valid: true,
        kind: 'achieved',
        required: 0,
        maxAchievable: maxAchievable,
        message: 'Target already achievable even with 0 grade points across your remaining ' + remaining + ' ' + (remaining === 1 ? 'credit' : 'credits') + ' (current weighted points: ' + existingW.toFixed(2) + ').'
      };
    }

    return {
      valid: true,
      kind: 'ok',
      required: required,
      maxAchievable: maxAchievable,
      message: 'Maintain an average SGPA of at least ' + required.toFixed(2) + ' across the next ' + remaining + ' ' + (remaining === 1 ? 'credit' : 'credits') + ' to reach ' + target.toFixed(2) + ' CGPA.'
    };
  }

  function drawChart(canvas, semList, maxScale) {
    if (!canvas || !canvas.parentElement) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = Math.max(240, canvas.parentElement.clientWidth || 320);
    const h = canvas.height = 220;
    ctx.clearRect(0, 0, w, h);
    const graded = semList.filter((s) => s.sgpa !== null);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textCol = isDark ? '#FFF0DC' : '#45060D';

    if (!graded.length) {
      ctx.fillStyle = isDark ? '#E8D5B7' : '#845458';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      window.SW.drawWrappedCanvasText(
        ctx,
        'Assign credits and grades to subjects to visualize semester SGPA.',
        w / 2, h / 2, Math.max(160, w - 36), 18
      );
      return;
    }

    const pad = 34;
    const plotW = w - pad * 2;
    const plotH = h - pad * 2;
    const maxP = Math.max(maxScale || 10, ...graded.map((g) => g.sgpa));

    ctx.strokeStyle = isDark ? 'rgba(232,213,183,0.16)' : 'rgba(121,11,19,0.12)';
    for (let i = 0; i <= 5; i++) {
      const y = pad + (i / 5) * plotH;
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
    }

    ctx.strokeStyle = isDark ? '#E8D5B7' : '#790B13';
    ctx.lineWidth = 3;
    ctx.beginPath();
    graded.forEach((g, i) => {
      const x = graded.length === 1 ? w / 2 : pad + (i / (graded.length - 1)) * plotW;
      const y = pad + plotH - (g.sgpa / maxP) * plotH;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.font = '11.5px sans-serif';
    ctx.textAlign = 'center';
    graded.forEach((g, i) => {
      const x = graded.length === 1 ? w / 2 : pad + (i / (graded.length - 1)) * plotW;
      const y = pad + plotH - (g.sgpa / maxP) * plotH;
      ctx.fillStyle = '#A61020';
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = textCol;
      ctx.fillText(g.sgpa.toFixed(2), x, Math.max(14, y - 10));
      ctx.fillText('S' + g.sem, x, h - 10);
    });
  }

  function render(mount) {
    const d = window.SW.data;
    const esc = window.SW.esc;
    const plural = window.SW.plural;
    const scale = d.gradingScale || [];
    const maxScale = getMaxScalePoint(scale);
    const stats = computeBySemester(d.subjects || []);
    const progLen = window.SW.getProgramLength();
    const savedTarget = window.SW.prefs.targetCgpa;
    const targetVal = Number.isFinite(Number(savedTarget)) && Number(savedTarget) > 0 && Number(savedTarget) <= maxScale ? Number(savedTarget) : '';

    mount.innerHTML =
      '<div class="page-header no-print">' +
        '<div><h2>SGPA &amp; CGPA Calculator</h2><p>Credit-weighted semester analytics, custom grading scales, backlog tracker, and target planner.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="gpaScaleBtn">Grading Scale (Max ' + maxScale + ')</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="gpaPrintBtn">Print Report</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="gpaAddBtn">+ Add Graded Subject</button>' +
        '</div>' +
      '</div>' +

      '<div class="grid-4" style="margin-bottom:22px;">' +
        '<div class="kpi-card"><div class="kpi-label">Overall CGPA</div><div class="kpi-value">' + (stats.cgpa === null ? '—' : stats.cgpa.toFixed(2)) + '</div><div class="kpi-meta">' + (stats.totalCredits ? 'Based on ' + plural(stats.totalCredits, 'credit') : 'No graded subjects yet') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Total Credits</div><div class="kpi-value">' + stats.totalCredits + '</div><div class="kpi-meta">Completed graded credits</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Semesters Graded</div><div class="kpi-value">' + stats.semesters.filter((s) => s.sgpa !== null).length + '</div><div class="kpi-meta">Out of ' + plural(progLen, 'semester') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Active Backlogs</div><div class="kpi-value">' + stats.backlogs.length + '</div><div class="kpi-meta">' + (stats.backlogs.length ? 'Needs clearance' : 'Clean record') + '</div></div>' +
      '</div>' +

      '<div class="grid-asymmetric" style="margin-bottom:22px;">' +
        '<div class="card"><div class="card-head"><h3>Semester Performance Graph</h3></div><div class="chart-box"><canvas id="gpaChartCanvas"></canvas></div></div>' +
        '<div class="card">' +
          '<div class="card-head"><h3>Target CGPA Planner</h3></div>' +
          '<form id="targetPlanForm" style="display:flex;flex-direction:column;gap:12px;" novalidate>' +
            '<div class="field"><label for="targetCgpaIn">Target Overall CGPA (0 &lt; value ≤ ' + maxScale + ')</label><input id="targetCgpaIn" type="number" step="0.01" class="input" placeholder="e.g., 8.50" value="' + esc(targetVal) + '"></div>' +
            '<div class="field"><label for="remCreditsIn">Remaining Credits Ahead (&gt; 0)</label><input id="remCreditsIn" type="number" step="0.5" class="input" placeholder="e.g., 24" value=""></div>' +
            '<div id="targetErrorMsg" class="field-error" role="alert" hidden></div>' +
            '<button type="submit" class="btn btn-primary btn-sm">Calculate Required Average</button>' +
            '<div id="targetResultBox" class="item-row"><div class="item-row-main"><strong>Enter target &amp; remaining credits</strong><span>Uses exact formula: ((Target × Total Credits) − Weighted Points) ÷ Remaining Credits</span></div></div>' +
          '</form>' +
        '</div>' +
      '</div>' +

      (stats.semesters.length
        ? stats.semesters.map((s) =>
            '<div class="card" style="margin-bottom:16px;">' +
              '<div class="card-head"><h3>Semester ' + s.sem + '</h3><span class="badge badge-burgundy">SGPA: ' + (s.sgpa === null ? '—' : s.sgpa.toFixed(2)) + ' • ' + plural(s.credits, 'credit') + '</span></div>' +
              '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Code</th><th>Credits</th><th>Grade</th><th>Points</th><th>Status</th><th class="no-print">Edit</th></tr></thead><tbody>' +
              s.subjects.map((sub) =>
                '<tr><td><strong>' + esc(sub.name) + '</strong></td><td>' + esc(sub.code || '—') + '</td><td>' + esc(sub.credits) + '</td><td>' + esc(sub.grade || '—') + '</td><td>' + (sub.gradePoint === '' || sub.gradePoint === null || sub.gradePoint === undefined ? '—' : esc(sub.gradePoint)) + '</td>' +
                '<td><span class="badge ' + (sub.isBacklog || sub.grade === 'F' ? 'badge-danger' : (sub.grade ? 'badge-ok' : '')) + '">' + (sub.isBacklog || sub.grade === 'F' ? 'Backlog' : (sub.grade ? 'Passed' : 'Pending')) + '</span></td>' +
                '<td class="no-print"><button type="button" class="btn btn-ghost btn-sm" data-edit-gpa="' + esc(sub.id) + '">Edit</button></td></tr>'
              ).join('') + '</tbody></table></div>' +
            '</div>'
          ).join('')
        : '<div class="empty-state"><h4>No subjects added yet</h4><p>Add subjects with credits and grades to compute exact SGPA and CGPA automatically.</p></div>');

    setTimeout(() => drawChart(mount.querySelector('#gpaChartCanvas'), stats.semesters, maxScale), 30);

    mount.querySelector('#gpaAddBtn').onclick = () => window.SW_Wallet.openSubjectModal(Number(d.profile.currentSemester) || 1, null, () => render(mount));
    mount.querySelector('#gpaPrintBtn').onclick = () => window.print();

    const tgtIn = mount.querySelector('#targetCgpaIn');
    const remIn = mount.querySelector('#remCreditsIn');
    const errEl = mount.querySelector('#targetErrorMsg');
    const box = mount.querySelector('#targetResultBox');

    const clearResult = () => {
      errEl.hidden = true;
      errEl.textContent = '';
      box.innerHTML = '<div class="item-row-main"><strong>Enter valid target &amp; remaining credits</strong><span>Previous result cleared. Click Calculate when both inputs are valid.</span></div>';
    };
    tgtIn.addEventListener('input', clearResult);
    remIn.addEventListener('input', clearResult);

    mount.querySelector('#targetPlanForm').addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const result = calculateTargetPlan(tgtIn.value, remIn.value, stats, maxScale);
      if (!result.valid) {
        errEl.textContent = result.error;
        errEl.hidden = false;
        box.innerHTML = '<div class="item-row-main"><strong style="color:var(--crimson);">Calculation paused</strong><span>Fix the validation error above to compute your target plan.</span></div>';
        return;
      }
      window.SW.prefs.targetCgpa = Number(tgtIn.value);
      window.SW.savePrefs();

      if (result.kind === 'impossible') {
        box.innerHTML = '<div class="item-row-main"><strong style="color:var(--crimson);">Target Impossible (' + result.required.toFixed(2) + ' required)</strong><span>' + esc(result.message) + '</span></div>';
      } else if (result.kind === 'achieved') {
        box.innerHTML = '<div class="item-row-main"><strong style="color:var(--status-ok);">Target Already Achieved</strong><span>' + esc(result.message) + '</span></div>';
      } else {
        box.innerHTML = '<div class="item-row-main"><strong>Required Average SGPA: ' + result.required.toFixed(2) + '</strong><span>' + esc(result.message) + '</span></div>';
      }
    });

    mount.querySelector('#gpaScaleBtn').addEventListener('click', () => {
      const curScale = window.SW.data.gradingScale || [];
      window.SW.openModal('Custom Grading Scale',
        '<p class="field-hint" style="margin-bottom:12px;">Format: one grade per line as <code>GRADE:POINTS</code> (e.g., <code>O:10</code>). Points must be finite non-negative numbers.</p>' +
        '<textarea id="scaleTextarea" class="textarea" rows="8">' + curScale.map((g) => g.grade + ':' + g.points).join('\n') + '</textarea>' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline" id="scCancel">Cancel</button><button type="button" class="btn btn-primary" id="scSave">Save Scale</button></div>',
        {
          onMount: (root, close) => {
            root.querySelector('#scCancel').onclick = close;
            root.querySelector('#scSave').onclick = () => {
              const lines = root.querySelector('#scaleTextarea').value.split('\n').map((l) => l.trim()).filter(Boolean);
              const parsed = lines.map((l) => {
                const parts = l.split(':');
                const pts = parts[1] !== undefined ? Number(parts[1].trim()) : NaN;
                return { grade: (parts[0] || '').trim(), points: pts };
              }).filter((g) => g.grade && Number.isFinite(g.points) && g.points >= 0);
              if (!parsed.length) {
                window.SW.toast('Please enter at least one valid grade line (e.g., O:10).', 'warn');
                return;
              }
              window.SW.data.gradingScale = parsed;
              window.SW.save();
              window.SW.toast('Custom grading scale saved.', 'ok');
              close();
              render(mount);
            };
          }
        }
      );
    });

    mount.querySelectorAll('[data-edit-gpa]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subj = window.SW.data.subjects.find((x) => x.id === btn.getAttribute('data-edit-gpa'));
        if (subj) window.SW_Wallet.openSubjectModal(subj.semester, subj, () => render(mount));
      });
    });
  }

  window.SW_Calculator = {
    render: render,
    computeBySemester: computeBySemester,
    calculateTargetPlan: calculateTargetPlan
  };
})();
