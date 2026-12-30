/* ============================================================
   SEMESTER WALLET 2.0 — ASSIGNMENTS, LAB WALLET, EXAM MODE,
   PROJECTS & TEAM MANAGEMENT, AND A4 PDF/PRINT STUDIO
   ============================================================ */

(function () {
  'use strict';

  const LAB_STATUSES = ['Not Started', 'Observation Completed', 'Record Written', 'Submitted', 'Signed', 'Pending Correction'];

  /* ============================================================
     1. ASSIGNMENTS
     ============================================================ */
  function openAddAssignmentModal(onDone) {
    let submitted = false;
    window.SW.openModal('New Assignment',
      '<form id="assignForm" class="form-grid">' +
        '<div class="field col-span-full"><label for="afTitle">Title *</label><input id="afTitle" class="input" required placeholder="e.g., OS Scheduling Report"></div>' +
        '<div class="field"><label for="afSubj">Subject</label><input id="afSubj" class="input" placeholder="Operating Systems"></div>' +
        '<div class="field"><label for="afSem">Semester</label><select id="afSem" class="select">' + window.SW.semesterOptionsHtml(window.SW.data.profile.currentSemester || 1, false) + '</select></div>' +
        '<div class="field"><label for="afDue">Due Date</label><input id="afDue" type="date" class="input" value="' + window.SW.todayISO() + '"></div>' +
        '<div class="field"><label for="afPrio">Priority</label><select id="afPrio" class="select"><option>Low</option><option selected>Medium</option><option>High</option></select></div>' +
        '<div class="field col-span-full"><label for="afNotes">Notes</label><textarea id="afNotes" class="textarea" rows="3"></textarea></div>' +
        '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="afCancel">Cancel</button><button type="submit" class="btn btn-primary" id="afSubmitBtn">Add Assignment</button></div>' +
      '</form>',
      { onMount: (root, close) => {
        root.querySelector('#afCancel').onclick = close;
        root.querySelector('#assignForm').addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitted) return;
          const title = root.querySelector('#afTitle').value.trim();
          if (!title) { window.SW.toast('Please enter an assignment title.', 'warn'); return; }
          submitted = true;
          root.querySelector('#afSubmitBtn').disabled = true;
          window.SW.data.assignments.push({
            id: window.SW.uid('asg'), title: title,
            subject: root.querySelector('#afSubj').value.trim(), semester: Number(root.querySelector('#afSem').value) || 1,
            dueDate: root.querySelector('#afDue').value, priority: root.querySelector('#afPrio').value,
            notes: root.querySelector('#afNotes').value.trim(), status: 'pending', createdAt: new Date().toISOString()
          });
          window.SW.save();
          window.SW.toast('Assignment added.', 'ok');
          close();
          if (typeof onDone === 'function') onDone();
        });
      }});
  }

  function render(mount) {
    const esc = window.SW.esc;
    const list = (window.SW.data.assignments || []).slice().sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;
      return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
    });

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Assignments</h2><p>Track deadlines, priorities, completion progress, and semester coursework.</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="addAssignBtn">+ New Assignment</button>' +
      '</div>' +
      (list.length
        ? '<div class="item-list">' + list.map((a) => {
            const done = a.status === 'completed';
            const du = window.SW.daysUntil(a.dueDate);
            return '<div class="item-row" style="' + (done ? 'opacity:0.68;' : '') + '">' +
              '<label class="checkbox-label" style="flex:1;min-width:0;">' +
                '<input type="checkbox" data-toggle-assign="' + esc(a.id) + '" ' + (done ? 'checked' : '') + '>' +
                '<span class="item-row-main"><strong style="' + (done ? 'text-decoration:line-through;' : '') + '">' + esc(a.title) + '</strong><span>' + esc(a.subject || 'General') + ' • Sem ' + esc(a.semester || 1) + ' • Due ' + window.SW.formatDate(a.dueDate) + (a.notes ? ' • ' + esc(a.notes) : '') + '</span></span>' +
              '</label>' +
              '<div style="display:flex;gap:8px;align-items:center;">' +
                '<span class="badge ' + (done ? 'badge-ok' : (du !== null && du < 0 ? 'badge-danger' : 'badge-warn')) + '">' + (done ? 'Completed' : esc(a.priority || 'Medium')) + '</span>' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-assign="' + esc(a.id) + '">Del</button>' +
              '</div>' +
            '</div>';
          }).join('') + '</div>'
        : '<div class="empty-state"><h4>No assignments tracked yet</h4><p>Add coursework deadlines to see live progress on your dashboard and calendar.</p></div>');

    mount.querySelector('#addAssignBtn').onclick = () => openAddAssignmentModal(() => render(mount));

    mount.querySelectorAll('[data-toggle-assign]').forEach((chk) => chk.addEventListener('change', () => {
      const a = window.SW.data.assignments.find((x) => x.id === chk.getAttribute('data-toggle-assign'));
      if (a) { a.status = chk.checked ? 'completed' : 'pending'; window.SW.save(); render(mount); }
    }));
    mount.querySelectorAll('[data-del-assign]').forEach((b) => b.onclick = () => {
      window.SW.data.assignments = window.SW.data.assignments.filter((x) => x.id !== b.getAttribute('data-del-assign'));
      window.SW.save(); render(mount);
    });
  }

  /* ============================================================
     2. DIGITAL LAB WALLET
     ============================================================ */
  function openLabModal(existing, onDone) {
    const l = existing || { number: (window.SW.data.labs.length + 1), subject: '', semester: window.SW.data.profile.currentSemester || 1, title: '', aim: '', apparatus: '', theory: '', diagramDataUrl: '', observations: '', calculations: '', procedure: '', code: '', output: '', result: '', viva: '', status: 'Not Started' };
    const esc = window.SW.esc;
    let diagUrl = l.diagramDataUrl || '';

    window.SW.openModal(existing ? 'Edit Lab Experiment' : 'New Lab Experiment',
      '<form id="labForm" class="form-grid">' +
        '<div class="field"><label>Exp Number</label><input id="lfNum" type="number" class="input" value="' + esc(l.number) + '"></div>' +
        '<div class="field"><label>Status</label><select id="lfStatus" class="select">' + LAB_STATUSES.map((st) => '<option ' + (l.status === st ? 'selected' : '') + '>' + esc(st) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label>Title *</label><input id="lfTitle" class="input" value="' + esc(l.title) + '" required></div>' +
        '<div class="field"><label>Subject *</label><input id="lfSubj" class="input" value="' + esc(l.subject) + '" required></div>' +
        '<div class="field col-span-full"><label>Aim</label><textarea id="lfAim" class="textarea" rows="2">' + esc(l.aim) + '</textarea></div>' +
        '<div class="field"><label>Apparatus / Requirements</label><textarea id="lfApp" class="textarea" rows="2">' + esc(l.apparatus) + '</textarea></div>' +
        '<div class="field"><label>Theory</label><textarea id="lfTheory" class="textarea" rows="2">' + esc(l.theory) + '</textarea></div>' +
        '<div class="field col-span-full"><label>Circuit / Block Diagram Image (Optional)</label><input id="lfDiag" type="file" accept="image/*" class="input"></div>' +
        '<div class="field"><label>Observation Table (CSV/Notes)</label><textarea id="lfObs" class="textarea" rows="3">' + esc(l.observations) + '</textarea></div>' +
        '<div class="field"><label>Calculations</label><textarea id="lfCalc" class="textarea" rows="3">' + esc(l.calculations) + '</textarea></div>' +
        '<div class="field col-span-full"><label>Procedure</label><textarea id="lfProc" class="textarea" rows="2">' + esc(l.procedure) + '</textarea></div>' +
        '<div class="field"><label>Program Code</label><textarea id="lfCode" class="textarea" rows="3" style="font-family:monospace;">' + esc(l.code) + '</textarea></div>' +
        '<div class="field"><label>Output &amp; Result</label><textarea id="lfOut" class="textarea" rows="3">' + esc(l.output) + '</textarea></div>' +
        '<div class="field"><label>Final Result</label><input id="lfRes" class="input" value="' + esc(l.result) + '"></div>' +
        '<div class="field"><label>Viva Questions &amp; Notes</label><input id="lfViva" class="input" value="' + esc(l.viva) + '"></div>' +
        '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="lfCancel">Cancel</button><button type="submit" class="btn btn-primary">Save Experiment</button></div>' +
      '</form>',
      {
        large: true,
        onMount: (root, close) => {
          root.querySelector('#lfCancel').onclick = close;
          root.querySelector('#lfDiag').addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => { diagUrl = String(r.result || ''); };
            r.readAsDataURL(f);
          });
          root.querySelector('#labForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const obj = {
              id: existing ? existing.id : window.SW.uid('lab'),
              number: Number(root.querySelector('#lfNum').value) || 1,
              subject: root.querySelector('#lfSubj').value.trim(),
              semester: Number(window.SW.data.profile.currentSemester) || 1,
              title: root.querySelector('#lfTitle').value.trim(),
              status: root.querySelector('#lfStatus').value,
              aim: root.querySelector('#lfAim').value.trim(),
              apparatus: root.querySelector('#lfApp').value.trim(),
              theory: root.querySelector('#lfTheory').value.trim(),
              diagramDataUrl: diagUrl,
              observations: root.querySelector('#lfObs').value.trim(),
              calculations: root.querySelector('#lfCalc').value.trim(),
              procedure: root.querySelector('#lfProc').value.trim(),
              code: root.querySelector('#lfCode').value,
              output: root.querySelector('#lfOut').value,
              result: root.querySelector('#lfRes').value.trim(),
              viva: root.querySelector('#lfViva').value.trim(),
              updatedAt: new Date().toISOString()
            };
            if (existing) {
              const i = window.SW.data.labs.findIndex((x) => x.id === existing.id);
              if (i >= 0) window.SW.data.labs[i] = obj;
            } else window.SW.data.labs.push(obj);
            window.SW.save(); close(); onDone();
          });
        }
      }
    );
  }

  function renderLabs(mount) {
    const esc = window.SW.esc;
    const labs = (window.SW.data.labs || []).slice().sort((a, b) => a.number - b.number);
    const done = labs.filter((l) => l.status === 'Submitted' || l.status === 'Signed').length;
    const pct = labs.length ? Math.round((done / labs.length) * 100) : 0;

    mount.innerHTML =
      '<div class="page-header no-print">' +
        '<div><h2>Digital Lab Wallet</h2><p>Store aim, diagrams, observation tables, code, outputs, results, and viva prep.</p></div>' +
        '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-outline btn-sm" id="labPrintBtn">Print Lab Record</button><button type="button" class="btn btn-primary btn-sm" id="addLabBtn">+ Add Experiment</button></div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:20px;"><div style="display:flex;justify-content:space-between;margin-bottom:8px;"><strong>Lab Completion Progress</strong><span>' + done + ' / ' + labs.length + ' Submitted/Signed (' + pct + '%)</span></div><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div></div>' +
      (labs.length
        ? '<div class="grid-2">' + labs.map((l) =>
            '<article class="card" style="display:flex;flex-direction:column;gap:8px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;"><span class="badge">Exp ' + esc(l.number) + '</span><span class="badge ' + (l.status === 'Signed' || l.status === 'Submitted' ? 'badge-ok' : (l.status === 'Pending Correction' ? 'badge-danger' : 'badge-warn')) + '">' + esc(l.status) + '</span></div>' +
              '<h3 style="font-family:var(--font-serif);font-size:19px;">' + esc(l.title) + '</h3>' +
              '<div class="field-hint">' + esc(l.subject) + '</div>' +
              (l.aim ? '<p style="font-size:13.5px;color:var(--text-secondary);"><strong>Aim:</strong> ' + esc(l.aim) + '</p>' : '') +
              (l.diagramDataUrl ? '<img src="' + esc(l.diagramDataUrl) + '" alt="Lab diagram" style="max-height:140px;object-fit:contain;border-radius:8px;border:1px solid var(--border-color);">' : '') +
              '<div style="display:flex;gap:8px;margin-top:auto;padding-top:10px;border-top:1px solid var(--border-color);" class="no-print">' +
                '<button type="button" class="btn btn-primary btn-sm" data-edit-lab="' + esc(l.id) + '">Open / Edit</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-lab="' + esc(l.id) + '">Delete</button>' +
              '</div>' +
            '</article>'
          ).join('') + '</div>'
        : '<div class="empty-state"><h4>No lab experiments yet</h4><p>Add your experiments with diagrams, tables, code, and viva notes.</p></div>');

    mount.querySelector('#labPrintBtn').onclick = () => window.print();
    mount.querySelector('#addLabBtn').onclick = () => openLabModal(null, () => renderLabs(mount));
    mount.querySelectorAll('[data-edit-lab]').forEach((b) => b.onclick = () => {
      const l = window.SW.data.labs.find((x) => x.id === b.getAttribute('data-edit-lab'));
      if (l) openLabModal(l, () => renderLabs(mount));
    });
    mount.querySelectorAll('[data-del-lab]').forEach((b) => b.onclick = () => {
      window.SW.data.labs = window.SW.data.labs.filter((x) => x.id !== b.getAttribute('data-del-lab'));
      window.SW.save(); renderLabs(mount);
    });
  }

  /* ============================================================
     3. SMART EXAM MODE (Schedule, Flashcards, Quiz, Pomodoro)
     ============================================================ */
  let examTab = 'plan';
  let fcIndex = 0;
  let fcFlipped = false;
  let pomoTimer = null;
  let pomoSeconds = 25 * 60;

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return dp[m][n];
  }

  function renderExams(mount) {
    const esc = window.SW.esc;
    const d = window.SW.data;
    const mins = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
    const secs = String(pomoSeconds % 60).padStart(2, '0');

    let body = '';
    if (examTab === 'plan') {
      body =
        '<div style="display:flex;justify-content:flex-end;margin-bottom:14px;"><button type="button" class="btn btn-primary btn-sm" id="addExamBtn">+ Generate Exam Plan</button></div>' +
        (d.exams.length
          ? '<div class="grid-2">' + d.exams.map((ex) => {
              const days = Math.max(0, window.SW.daysUntil(ex.date) ?? 0);
              const units = String(ex.remainingUnits || '').split(',').map((u) => u.trim()).filter(Boolean);
              const perDay = days > 0 ? Math.max(1, Math.ceil(units.length / days)) : units.length;
              return '<div class="card">' +
                '<div class="card-head"><div><h3>' + esc(ex.subject) + '</h3><span class="field-hint">' + window.SW.formatDate(ex.date) + ' • ' + esc(ex.hoursPerDay) + ' hrs/day</span></div><span class="badge badge-burgundy">' + (days === 0 ? 'Today' : days + 'd left') + '</span></div>' +
                '<p style="font-size:13.5px;margin-bottom:10px;">Target: <strong>' + perDay + ' unit(s)/day</strong> • Completed: ' + esc(ex.completedUnits || 'None') + '</p>' +
                '<div class="item-list">' + (units.length ? units.map((u, idx) => '<label class="item-row checkbox-label" style="padding:8px 10px;"><input type="checkbox" data-ex-chk="' + esc(ex.id) + ':' + idx + '" ' + ((ex.checklist || []).includes(idx) ? 'checked' : '') + '><span>' + esc(u) + '</span></label>').join('') : '<span class="field-hint">No remaining units listed.</span>') + '</div>' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);margin-top:10px;" data-del-ex="' + esc(ex.id) + '">Remove Plan</button>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="empty-state"><h4>No exam plans yet</h4><p>Enter your subject, exam date, study hours, and syllabus units to generate a focused daily countdown schedule.</p></div>');
    } else if (examTab === 'flashcards') {
      const cards = d.flashcards || [];
      if (fcIndex >= cards.length) fcIndex = 0;
      const card = cards[fcIndex];
      body =
        '<div style="display:flex;justify-content:flex-end;margin-bottom:14px;"><button type="button" class="btn btn-primary btn-sm" id="addFcBtn">+ Add Flashcard</button></div>' +
        (card
          ? '<div class="flashcard-stage"><div id="fcCardEl" class="flashcard ' + (fcFlipped ? 'flipped' : '') + '">' +
              '<span class="badge">' + esc(card.subject || 'General') + ' • ' + (fcFlipped ? 'Answer' : 'Question') + '</span>' +
              '<h3 style="font-family:var(--font-serif);font-size:22px;">' + esc(fcFlipped ? card.answer : card.question) + '</h3>' +
              '<span style="font-size:12px;opacity:0.75;">Click card to flip (' + (fcIndex + 1) + ' / ' + cards.length + ')</span>' +
            '</div></div>' +
            '<div style="display:flex;justify-content:center;gap:10px;"><button type="button" class="btn btn-outline btn-sm" id="fcPrev">← Prev</button><button type="button" class="btn btn-primary btn-sm" id="fcNext">Next →</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" id="fcDel">Delete</button></div>'
          : '<div class="empty-state"><h4>No flashcards yet</h4><p>Add key definitions, formulas, and viva questions for rapid revision.</p></div>');
    } else if (examTab === 'quiz') {
      const qs = d.questions || [];
      body =
        '<div style="display:flex;justify-content:flex-end;margin-bottom:14px;"><button type="button" class="btn btn-primary btn-sm" id="addQBtn">+ Add Practice Question</button></div>' +
        (qs.length
          ? '<div class="item-list">' + qs.map((q) =>
              '<div class="card"><div class="card-head"><div><span class="badge">' + esc(q.type) + ' • ' + esc(q.subject || 'General') + '</span>' + (q.weak ? ' <span class="badge badge-danger">Weak Topic</span>' : '') + '<h3 style="font-family:var(--font-serif);font-size:18px;margin-top:8px;">' + esc(q.prompt) + '</h3></div><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-q="' + esc(q.id) + '">Del</button></div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><input class="input" style="flex:1;min-width:200px;" data-ans-in="' + esc(q.id) + '" placeholder="Type your answer..."><button type="button" class="btn btn-primary btn-sm" data-eval-q="' + esc(q.id) + '">Check Answer</button></div>' +
              '<div id="evalOut_' + esc(q.id) + '" style="margin-top:8px;font-size:13.5px;"></div></div>'
            ).join('') + '</div>'
          : '<div class="empty-state"><h4>No practice questions yet</h4><p>Add MCQs, fill-in-the-blanks, short or long answer prompts with automatic spelling-tolerant evaluation.</p></div>');
    } else {
      body =
        '<div class="card" style="text-align:center;max-width:460px;margin:0 auto;padding:34px;">' +
          '<span class="eyebrow eyebrow-dark">Distraction-Free Focus</span>' +
          '<div id="pomoDisplay" style="font-family:var(--font-display);font-size:74px;margin:16px 0;">' + mins + ':' + secs + '</div>' +
          '<div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary" id="pomoStartBtn">' + (pomoTimer ? 'Pause' : 'Start Focus') + '</button>' +
            '<button type="button" class="btn btn-outline" id="pomoResetBtn">Reset 25m</button>' +
            '<button type="button" class="btn btn-outline" id="pomoBreakBtn">5m Break</button>' +
          '</div>' +
        '</div>';
    }

    mount.innerHTML =
      '<div class="page-header"><div><h2>Smart Exam Mode</h2><p>Plan daily revision targets, practice flashcards &amp; quizzes, track weak topics, and focus with Pomodoro.</p></div></div>' +
      '<div class="tab-bar">' +
        [['plan', 'Study Plans'], ['flashcards', 'Flashcards'], ['quiz', 'Practice Quiz'], ['pomodoro', 'Pomodoro Timer']].map(([k, lbl]) =>
          '<button type="button" class="tab-btn ' + (examTab === k ? 'active' : '') + '" data-ex-tab="' + k + '">' + lbl + '</button>'
        ).join('') +
      '</div>' + body;

    mount.querySelectorAll('[data-ex-tab]').forEach((b) => b.onclick = () => { examTab = b.getAttribute('data-ex-tab'); renderExams(mount); });

    mount.querySelector('#addExamBtn')?.addEventListener('click', () => {
      window.SW.openModal('Generate Study Plan',
        '<form id="exForm" class="form-grid">' +
          '<div class="field"><label>Subject *</label><input id="exSubj" class="input" required></div>' +
          '<div class="field"><label>Exam Date *</label><input id="exDate" type="date" class="input" value="' + window.SW.todayISO() + '" required></div>' +
          '<div class="field"><label>Study Hours / Day</label><input id="exHrs" type="number" min="1" max="16" class="input" value="3"></div>' +
          '<div class="field"><label>Completed Units</label><input id="exDone" class="input" placeholder="e.g., Unit 1"></div>' +
          '<div class="field col-span-full"><label>Remaining Units (comma separated)</label><input id="exRem" class="input" placeholder="Unit 2, Unit 3, Unit 4, Unit 5"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="exCancel">Cancel</button><button type="submit" class="btn btn-primary">Create Plan</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#exCancel').onclick = close;
          root.querySelector('#exForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.exams.push({ id: window.SW.uid('exm'), subject: root.querySelector('#exSubj').value.trim(), date: root.querySelector('#exDate').value, hoursPerDay: Number(root.querySelector('#exHrs').value) || 3, completedUnits: root.querySelector('#exDone').value.trim(), remainingUnits: root.querySelector('#exRem').value.trim(), checklist: [] });
            window.SW.save(); close(); renderExams(mount);
          });
        }});
    });
    mount.querySelectorAll('[data-ex-chk]').forEach((chk) => chk.addEventListener('change', () => {
      const [id, idx] = chk.getAttribute('data-ex-chk').split(':');
      const ex = window.SW.data.exams.find((x) => x.id === id);
      if (!ex) return;
      const num = Number(idx);
      ex.checklist = ex.checklist || [];
      if (chk.checked && !ex.checklist.includes(num)) ex.checklist.push(num);
      if (!chk.checked) ex.checklist = ex.checklist.filter((x) => x !== num);
      window.SW.save();
    }));
    mount.querySelectorAll('[data-del-ex]').forEach((b) => b.onclick = () => {
      window.SW.data.exams = window.SW.data.exams.filter((x) => x.id !== b.getAttribute('data-del-ex'));
      window.SW.save(); renderExams(mount);
    });

    // Flashcards
    mount.querySelector('#addFcBtn')?.addEventListener('click', () => {
      window.SW.openModal('New Flashcard',
        '<form id="fcForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Subject</label><input id="fcSubj" class="input"></div>' +
          '<div class="field col-span-full"><label>Question / Front *</label><textarea id="fcQ" class="textarea" required></textarea></div>' +
          '<div class="field col-span-full"><label>Answer / Back *</label><textarea id="fcA" class="textarea" required></textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="fcCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#fcCancel').onclick = close;
          root.querySelector('#fcForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.flashcards.push({ id: window.SW.uid('fc'), subject: root.querySelector('#fcSubj').value.trim(), question: root.querySelector('#fcQ').value.trim(), answer: root.querySelector('#fcA').value.trim() });
            window.SW.save(); close(); renderExams(mount);
          });
        }});
    });
    mount.querySelector('#fcCardEl')?.addEventListener('click', () => { fcFlipped = !fcFlipped; renderExams(mount); });
    mount.querySelector('#fcPrev')?.addEventListener('click', () => { fcFlipped = false; fcIndex = (fcIndex - 1 + d.flashcards.length) % d.flashcards.length; renderExams(mount); });
    mount.querySelector('#fcNext')?.addEventListener('click', () => { fcFlipped = false; fcIndex = (fcIndex + 1) % d.flashcards.length; renderExams(mount); });
    mount.querySelector('#fcDel')?.addEventListener('click', () => { d.flashcards.splice(fcIndex, 1); fcFlipped = false; window.SW.save(); renderExams(mount); });

    // Quiz
    mount.querySelector('#addQBtn')?.addEventListener('click', () => {
      window.SW.openModal('Add Practice Question',
        '<form id="qForm" class="form-grid">' +
          '<div class="field"><label>Subject</label><input id="qfSubj" class="input"></div>' +
          '<div class="field"><label>Type</label><select id="qfType" class="select"><option>Short Answer</option><option>Fill in the Blank</option><option>MCQ</option><option>Long Answer</option></select></div>' +
          '<div class="field col-span-full"><label>Question *</label><textarea id="qfP" class="textarea" required></textarea></div>' +
          '<div class="field col-span-full"><label>Expected Answer *</label><input id="qfA" class="input" required></div>' +
          '<div class="field col-span-full"><label>Explanation</label><input id="qfE" class="input"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="qfCancel">Cancel</button><button type="submit" class="btn btn-primary">Add</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#qfCancel').onclick = close;
          root.querySelector('#qForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.questions.push({ id: window.SW.uid('q'), subject: root.querySelector('#qfSubj').value.trim(), type: root.querySelector('#qfType').value, prompt: root.querySelector('#qfP').value.trim(), answer: root.querySelector('#qfA').value.trim(), explanation: root.querySelector('#qfE').value.trim(), weak: false });
            window.SW.save(); close(); renderExams(mount);
          });
        }});
    });
    mount.querySelectorAll('[data-eval-q]').forEach((b) => b.onclick = () => {
      const q = d.questions.find((x) => x.id === b.getAttribute('data-eval-q'));
      if (!q) return;
      const userAns = (mount.querySelector('[data-ans-in="' + q.id + '"]')?.value || '').trim().toLowerCase();
      const target = q.answer.trim().toLowerCase();
      const dist = levenshtein(userAns, target);
      const tol = Math.max(1, Math.floor(target.length * 0.22));
      const correct = userAns && (userAns === target || dist <= tol || (target.length > 6 && userAns.includes(target)));
      q.weak = !correct;
      window.SW.save();
      const out = mount.querySelector('#evalOut_' + q.id);
      if (out) {
        out.innerHTML = correct
          ? '<span class="badge badge-ok">Correct!</span> ' + (dist > 0 ? '<span class="field-hint">(Minor spelling difference tolerated)</span>' : '')
          : '<span class="badge badge-danger">Needs Review</span> Expected: <strong>' + esc(q.answer) + '</strong>' + (q.explanation ? ' — ' + esc(q.explanation) : '');
      }
    });
    mount.querySelectorAll('[data-del-q]').forEach((b) => b.onclick = () => {
      d.questions = d.questions.filter((x) => x.id !== b.getAttribute('data-del-q'));
      window.SW.save(); renderExams(mount);
    });

    // Pomodoro
    mount.querySelector('#pomoStartBtn')?.addEventListener('click', () => {
      if (pomoTimer) {
        clearInterval(pomoTimer);
        pomoTimer = null;
        renderExams(mount);
      } else {
        pomoTimer = setInterval(() => {
          pomoSeconds = Math.max(0, pomoSeconds - 1);
          const el = document.getElementById('pomoDisplay');
          if (el) el.textContent = String(Math.floor(pomoSeconds / 60)).padStart(2, '0') + ':' + String(pomoSeconds % 60).padStart(2, '0');
          if (pomoSeconds === 0) {
            clearInterval(pomoTimer);
            pomoTimer = null;
            window.SW.toast('Pomodoro session completed! Take a short break.', 'ok');
          }
        }, 1000);
        renderExams(mount);
      }
    });
    mount.querySelector('#pomoResetBtn')?.addEventListener('click', () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 25 * 60; renderExams(mount); });
    mount.querySelector('#pomoBreakBtn')?.addEventListener('click', () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = 5 * 60; renderExams(mount); });
  }

  /* ============================================================
     4. PROJECTS & TEAM MANAGEMENT
     ============================================================ */
  function renderProjects(mount) {
    const esc = window.SW.esc;
    const projects = window.SW.data.projects || [];
    mount.innerHTML =
      '<div class="page-header no-print"><div><h2>Projects &amp; Team Management</h2><p>Assign responsibilities, track progress, peer-evaluate out of 10, and print team reports.</p></div>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-outline btn-sm" onclick="window.print()">Print Report</button><button type="button" class="btn btn-primary btn-sm" id="addProjBtn">+ New Project</button></div></div>' +
      (projects.length
        ? '<div class="grid-2">' + projects.map((p) => {
            const avg = p.members && p.members.length
              ? (p.members.reduce((s, m) => s + (Number(m.score) || 0), 0) / p.members.length).toFixed(1)
              : '—';
            return '<div class="card">' +
              '<div class="card-head"><div><h3>' + esc(p.title) + '</h3><span class="field-hint">' + esc(p.course || 'Team Project') + ' • Due ' + window.SW.formatDate(p.deadline) + '</span></div><span class="badge badge-burgundy">' + esc(p.progress || 0) + '%</span></div>' +
              '<div class="progress-track" style="margin-bottom:12px;"><div class="progress-fill" style="width:' + esc(p.progress || 0) + '%;"></div></div>' +
              '<p class="field-hint" style="margin-bottom:10px;">Team Average Rating: <strong>' + avg + ' / 10</strong> (mean of individual ratings)</p>' +
              ((p.members || []).length
                ? '<div class="item-list" style="margin-bottom:12px;">' + p.members.map((m, i) =>
                    '<div class="item-row" style="padding:9px 11px;"><div class="item-row-main"><strong>' + esc(m.name) + ' <span class="badge">' + esc(m.score || 0) + '/10</span></strong><span>' + esc(m.role || 'Member') + (m.task ? ' • ' + esc(m.task) : '') + (m.dispute ? ' • Dispute noted' : '') + '</span></div>' +
                    '<button type="button" class="btn btn-ghost btn-sm no-print" data-rate-mem="' + esc(p.id) + ':' + i + '">Eval</button></div>'
                  ).join('') + '</div>'
                : '<p class="field-hint" style="margin-bottom:12px;">No members added yet.</p>') +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;" class="no-print">' +
                '<button type="button" class="btn btn-outline btn-sm" data-add-mem="' + esc(p.id) + '">+ Member</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-prog-proj="' + esc(p.id) + '">Progress +25%</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-proj="' + esc(p.id) + '">Del</button>' +
              '</div>' +
            '</div>';
          }).join('') + '</div>'
        : '<div class="empty-state"><h4>No projects yet</h4><p>Create a project to track team members, deliverables, and transparent contribution ratings.</p></div>');

    mount.querySelector('#addProjBtn').onclick = () => {
      window.SW.openModal('New Project',
        '<form id="prForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Project Title *</label><input id="prTitle" class="input" required></div>' +
          '<div class="field"><label>Course</label><input id="prCourse" class="input"></div>' +
          '<div class="field"><label>Deadline</label><input id="prDue" type="date" class="input" value="' + window.SW.todayISO() + '"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="prCancel">Cancel</button><button type="submit" class="btn btn-primary">Create</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#prCancel').onclick = close;
          root.querySelector('#prForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.projects.push({ id: window.SW.uid('prj'), title: root.querySelector('#prTitle').value.trim(), course: root.querySelector('#prCourse').value.trim(), deadline: root.querySelector('#prDue').value, progress: 0, members: [] });
            window.SW.save(); close(); renderProjects(mount);
          });
        }});
    };
    mount.querySelectorAll('[data-add-mem]').forEach((b) => b.onclick = () => {
      const p = projects.find((x) => x.id === b.getAttribute('data-add-mem'));
      if (!p) return;
      window.SW.openModal('Add Team Member',
        '<form id="memForm" class="form-grid">' +
          '<div class="field"><label>Name *</label><input id="mmName" class="input" required></div>' +
          '<div class="field"><label>Role</label><input id="mmRole" class="input" placeholder="Developer / Lead"></div>' +
          '<div class="field col-span-full"><label>Assigned Responsibility</label><input id="mmTask" class="input"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="mmCancel">Cancel</button><button type="submit" class="btn btn-primary">Add</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#mmCancel').onclick = close;
          root.querySelector('#memForm').addEventListener('submit', (e) => {
            e.preventDefault();
            p.members.push({ name: root.querySelector('#mmName').value.trim(), role: root.querySelector('#mmRole').value.trim(), task: root.querySelector('#mmTask').value.trim(), score: 8, dispute: '' });
            window.SW.save(); close(); renderProjects(mount);
          });
        }});
    });
    mount.querySelectorAll('[data-rate-mem]').forEach((b) => b.onclick = () => {
      const [id, idx] = b.getAttribute('data-rate-mem').split(':');
      const p = projects.find((x) => x.id === id);
      const m = p && p.members[Number(idx)];
      if (!m) return;
      window.SW.openModal('Evaluate ' + m.name,
        '<form id="evForm" class="form-grid">' +
          '<div class="field"><label>Contribution Score (0–10)</label><input id="evScore" type="number" min="0" max="10" step="0.5" class="input" value="' + (m.score || 8) + '"></div>' +
          '<div class="field col-span-full"><label>Dispute / Correction Note (Optional)</label><input id="evDisp" class="input" value="' + esc(m.dispute || '') + '"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="evCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#evCancel').onclick = close;
          root.querySelector('#evForm').addEventListener('submit', (e) => {
            e.preventDefault();
            m.score = Math.max(0, Math.min(10, Number(root.querySelector('#evScore').value) || 0));
            m.dispute = root.querySelector('#evDisp').value.trim();
            window.SW.save(); close(); renderProjects(mount);
          });
        }});
    });
    mount.querySelectorAll('[data-prog-proj]').forEach((b) => b.onclick = () => {
      const p = projects.find((x) => x.id === b.getAttribute('data-prog-proj'));
      if (p) { p.progress = Math.min(100, (Number(p.progress) || 0) + 25); window.SW.save(); renderProjects(mount); }
    });
    mount.querySelectorAll('[data-del-proj]').forEach((b) => b.onclick = () => {
      window.SW.data.projects = window.SW.data.projects.filter((x) => x.id !== b.getAttribute('data-del-proj'));
      window.SW.save(); renderProjects(mount);
    });
  }

  /* ============================================================
     5. SMART PDF & A4 PRINT STUDIO
     Multi-diagram/table A4 sheet builder + optional pdf-lib check
     ============================================================ */
  let printItems = [];
  let printCols = 2;
  let printMargin = 18;

  function renderPdfTools(mount) {
    const hasPdfLib = typeof window.PDFLib !== 'undefined';
    mount.innerHTML =
      '<div class="page-header no-print">' +
        '<div><h2>Smart PDF &amp; A4 Print Studio</h2><p>Arrange multiple diagrams or observation tables per A4 page with custom margins and print/PDF export.</p></div>' +
        '<span class="badge ' + (hasPdfLib ? 'badge-ok' : 'badge-warn') + '">' + (hasPdfLib ? 'pdf-lib Loaded' : 'A4 Print Mode (Add vendor/pdf-lib.min.js for Binary Merge/Split)') + '</span>' +
      '</div>' +
      '<div class="grid-asymmetric">' +
        '<div class="card no-print">' +
          '<div class="card-head"><h3>Layout Controls</h3></div>' +
          '<div style="display:flex;flex-direction:column;gap:14px;">' +
            '<div class="field"><label>Add Diagrams / Images (Image-to-PDF/Print)</label><input id="psFiles" type="file" accept="image/*" multiple class="input"></div>' +
            '<div class="form-grid">' +
              '<div class="field"><label>Items Per Row</label><select id="psCols" class="select"><option value="1" ' + (printCols === 1 ? 'selected' : '') + '>1 Column</option><option value="2" ' + (printCols === 2 ? 'selected' : '') + '>2 Columns (4/page)</option></select></div>' +
              '<div class="field"><label>Page Margin (px)</label><input id="psMargin" type="number" min="6" max="50" class="input" value="' + printMargin + '"></div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-primary btn-sm" id="psPrintBtn">Print / Save as PDF</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="psAddTableBtn">+ Sample Obs Table</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="psClearBtn">Clear Sheet</button>' +
            '</div>' +
            '<p class="field-hint">Tip: In your browser print dialog, choose "Save as PDF" and Paper Size "A4". For direct binary PDF merge, split, rotate, or compression, drop <code>pdf-lib.min.js</code> into <code>vendor/</code> and uncomment its tag in <code>index.html</code>.</p>' +
          '</div>' +
        '</div>' +
        '<div class="card"><div class="card-head no-print"><h3>A4 Print Preview</h3><span class="badge">' + printItems.length + ' items</span></div>' +
          '<div class="print-sheet" style="grid-template-columns:repeat(' + printCols + ',1fr);padding:' + printMargin + 'px;">' +
            (printItems.length
              ? printItems.map((it, idx) =>
                  '<div class="print-sheet-cell">' +
                    (it.type === 'img'
                      ? '<img src="' + it.src + '" alt="' + window.SW.esc(it.label) + '"><span style="margin-top:4px;">' + window.SW.esc(it.label) + '</span>'
                      : '<strong style="margin-bottom:4px;">' + window.SW.esc(it.label) + '</strong><table style="width:100%;border-collapse:collapse;font-size:10px;" border="1"><tr><th>S.No</th><th>Input</th><th>Output</th></tr><tr><td>1</td><td></td><td></td></tr><tr><td>2</td><td></td><td></td></tr></table>') +
                    '<button type="button" class="btn btn-ghost btn-sm no-print" style="font-size:10px;padding:2px 6px;" data-rm-ps="' + idx + '">Remove</button>' +
                  '</div>'
                ).join('')
              : '<div style="grid-column:1/-1;display:flex;align-items:center;justify-content:center;color:#845458;font-size:13px;text-align:center;">Upload diagrams or add observation tables to build your A4 sheet.</div>') +
          '</div>' +
        '</div>' +
      '</div>';

    mount.querySelector('#psFiles').addEventListener('change', (e) => {
      Array.from(e.target.files || []).forEach((f) => {
        const r = new FileReader();
        r.onload = () => { printItems.push({ type: 'img', src: String(r.result), label: f.name.replace(/\.[^/.]+$/, '') }); renderPdfTools(mount); };
        r.readAsDataURL(f);
      });
    });
    mount.querySelector('#psCols').addEventListener('change', (e) => { printCols = Number(e.target.value) || 2; renderPdfTools(mount); });
    mount.querySelector('#psMargin').addEventListener('change', (e) => { printMargin = Number(e.target.value) || 18; renderPdfTools(mount); });
    mount.querySelector('#psPrintBtn').onclick = () => window.print();
    mount.querySelector('#psAddTableBtn').onclick = () => { printItems.push({ type: 'table', label: 'Observation Table ' + (printItems.length + 1) }); renderPdfTools(mount); };
    mount.querySelector('#psClearBtn').onclick = () => { printItems = []; renderPdfTools(mount); };
    mount.querySelectorAll('[data-rm-ps]').forEach((b) => b.onclick = () => { printItems.splice(Number(b.getAttribute('data-rm-ps')), 1); renderPdfTools(mount); });
  }

  window.SW_Assignments = {
    render: render,
    openAddModal: openAddAssignmentModal,
    renderLabs: renderLabs,
    renderExams: renderExams,
    renderProjects: renderProjects,
    renderPdfTools: renderPdfTools
  };
})();
