/* ============================================================
   SEMESTER WALLET 2.0 — INTERACTIVE LEATHER WALLET & SEMESTERS
   Tactile 3D burgundy wallet + selectable semester cards +
   complete subject manager per semester.
   ============================================================ */

(function () {
  'use strict';

  let selectedSem = null;
  let walletOpen = true;

  function calcSemSummary(sem) {
    const d = window.SW.data;
    const subjects = (d.subjects || []).filter((s) => Number(s.semester) === sem);
    const resources = (d.resources || []).filter((r) => Number(r.semester) === sem && r.scope !== 'personal');
    const pendingAssign = (d.assignments || []).filter((a) => Number(a.semester) === sem && a.status !== 'completed').length;

    const conducted = subjects.reduce((acc, s) => acc + (Number(s.conducted) || 0), 0);
    const attended = subjects.reduce((acc, s) => acc + (Number(s.attended) || 0), 0);
    const attPct = conducted > 0 ? Math.round((attended / conducted) * 100) : null;

    let w = 0, c = 0;
    subjects.forEach((s) => {
      const cr = Number(s.credits) || 0;
      if (cr > 0 && s.gradePoint !== '' && s.gradePoint !== null && s.gradePoint !== undefined) {
        w += cr * Number(s.gradePoint);
        c += cr;
      }
    });
    const sgpa = c > 0 ? (w / c).toFixed(2) : null;

    const cur = Number(d.profile.currentSemester) || 1;
    const status = sem < cur ? 'Completed' : (sem === cur ? 'Active' : 'Upcoming');
    const admYear = Number(d.profile.admissionYear) || new Date().getFullYear();
    const yrIdx = Math.floor((sem - 1) / 2);
    const academicYear = (admYear + yrIdx) + '–' + String(admYear + yrIdx + 1).slice(-2);

    const completion = subjects.length
      ? Math.round((subjects.filter((s) => s.gradePoint !== '' && s.gradePoint !== null && s.gradePoint !== undefined).length / subjects.length) * 100)
      : (sem < cur ? 100 : 0);

    return { subjects, resourcesCount: resources.length, pendingAssign, attPct, sgpa, status, academicYear, completion };
  }

  function openSubjectModal(defaultSem, existing, onDone) {
    const s = existing || { semester: defaultSem, code: '', name: '', credits: 3, conducted: 0, attended: 0, grade: '', gradePoint: '' };
    const progLen = Number(window.SW.data.profile.programLength) || 8;
    const scale = window.SW.data.gradingScale || [];
    const esc = window.SW.esc;

    window.SW.openModal(existing ? 'Edit Subject' : 'Add Subject to Semester ' + defaultSem,
      '<form id="subjectForm" class="form-grid">' +
        '<div class="field"><label for="sfName">Subject Name *</label><input id="sfName" class="input" value="' + esc(s.name) + '" placeholder="e.g., Data Structures" required></div>' +
        '<div class="field"><label for="sfCode">Subject Code</label><input id="sfCode" class="input" value="' + esc(s.code) + '" placeholder="e.g., CS3301"></div>' +
        '<div class="field"><label for="sfSem">Semester</label><select id="sfSem" class="select">' +
          Array.from({ length: progLen }, (_, i) => i + 1).map((n) => '<option value="' + n + '" ' + (Number(s.semester) === n ? 'selected' : '') + '>Semester ' + n + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label for="sfCredits">Credits</label><input id="sfCredits" type="number" step="0.5" min="0" max="12" class="input" value="' + esc(s.credits) + '"></div>' +
        '<div class="field"><label for="sfGrade">Grade (Optional)</label><select id="sfGrade" class="select"><option value="">Not Graded Yet</option>' +
          scale.map((g) => '<option value="' + esc(g.grade) + '" data-pts="' + g.points + '" ' + (s.grade === g.grade ? 'selected' : '') + '>' + esc(g.grade) + ' (' + g.points + ')</option>').join('') +
        '</select></div>' +
        '<div class="field"><label for="sfPts">Grade Points</label><input id="sfPts" type="number" step="0.1" min="0" max="10" class="input" value="' + esc(s.gradePoint) + '" placeholder="Auto or custom"></div>' +
        '<div class="field"><label for="sfCond">Classes Conducted</label><input id="sfCond" type="number" min="0" class="input" value="' + esc(s.conducted || 0) + '"></div>' +
        '<div class="field"><label for="sfAtt">Classes Attended</label><input id="sfAtt" type="number" min="0" class="input" value="' + esc(s.attended || 0) + '"></div>' +
        '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;">' +
          '<button type="button" class="btn btn-outline" id="sfCancel">Cancel</button>' +
          '<button type="submit" class="btn btn-primary">Save Subject</button>' +
        '</div>' +
      '</form>',
      {
        onMount: (root, close) => {
          root.querySelector('#sfCancel').onclick = close;
          const gradeSel = root.querySelector('#sfGrade');
          const ptsIn = root.querySelector('#sfPts');
          gradeSel.addEventListener('change', () => {
            const opt = gradeSel.selectedOptions[0];
            ptsIn.value = opt && opt.dataset.pts !== undefined ? opt.dataset.pts : '';
          });
          root.querySelector('#subjectForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const conducted = Math.max(0, Number(root.querySelector('#sfCond').value) || 0);
            const attended = Math.min(conducted, Math.max(0, Number(root.querySelector('#sfAtt').value) || 0));
            const rawPts = ptsIn.value.trim();
            const obj = {
              id: existing ? existing.id : window.SW.uid('subj'),
              name: root.querySelector('#sfName').value.trim(),
              code: root.querySelector('#sfCode').value.trim(),
              semester: Number(root.querySelector('#sfSem').value) || 1,
              credits: Number(root.querySelector('#sfCredits').value) || 0,
              grade: gradeSel.value,
              gradePoint: rawPts === '' ? '' : Number(rawPts),
              isBacklog: gradeSel.value === 'F' || (rawPts !== '' && Number(rawPts) === 0),
              conducted: conducted,
              attended: attended,
              monthlyHistory: existing ? (existing.monthlyHistory || []) : []
            };
            if (existing) {
              const idx = window.SW.data.subjects.findIndex((x) => x.id === existing.id);
              if (idx >= 0) window.SW.data.subjects[idx] = obj;
            } else {
              window.SW.data.subjects.push(obj);
            }
            window.SW.save();
            window.SW.toast(existing ? 'Subject updated.' : 'Subject added to Semester ' + obj.semester + '.', 'ok');
            close();
            if (onDone) onDone(obj.semester);
          });
        }
      }
    );
  }

  function render(mount) {
    const d = window.SW.data;
    const progLen = Number(d.profile.programLength) || 8;
    if (selectedSem > progLen) selectedSem = Number(d.profile.currentSemester) || 1;
    if (!selectedSem) selectedSem = Number(d.profile.currentSemester) || 1;

    const esc = window.SW.esc;
    const activeSum = calcSemSummary(selectedSem);

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>My Semester Wallet</h2><p>Select any semester card to inspect subjects, attendance, resources, and SGPA.</p></div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="walletToggleBtn">' + (walletOpen ? 'Close Wallet' : 'Open Wallet') + '</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="walletAddSubjectBtn">+ Add Subject</button>' +
        '</div>' +
      '</div>' +

      '<div class="wallet-showcase" style="margin-bottom:24px;">' +
        '<div class="wallet-deck-panel">' +
          '<div class="hero-wallet-scene ' + (walletOpen ? 'wallet-open' : '') + '" id="dashWalletScene" style="height:315px;width:100%;">' +
            '<div class="hero-card-stack" style="width:265px;top:6px;">' +
              '<div class="floating-sem-card card-back" style="height:126px;padding:12px 14px;top:-4px;"><div class="card-top"><span>Degree</span><span>' + progLen + ' Sem</span></div><div class="card-title" style="font-size:20px;">ARCHIVE</div></div>' +
              '<div class="floating-sem-card card-front" style="height:126px;padding:12px 14px;top:36px;"><div class="card-top"><span>Selected</span><span>' + esc(activeSum.status) + '</span></div><div class="card-title" style="font-size:22px;">SEMESTER ' + selectedSem + '</div><div class="card-meta"><span>' + activeSum.subjects.length + ' subj</span><span>' + (activeSum.sgpa || '—') + ' SGPA</span></div></div>' +
            '</div>' +
            '<div class="leather-wallet" id="dashLeatherWallet" style="height:165px;width:min(315px,96%);">' +
              '<div class="wallet-hint">Tap to ' + (walletOpen ? 'close' : 'open') + ' wallet</div>' +
              '<div class="wallet-emboss"><div class="emboss-label">' + esc(d.profile.degree || 'Degree Vault') + '</div><div class="emboss-title" style="font-size:22px;">SEMESTER WALLET</div></div>' +
              '<div class="wallet-clasp" style="width:58px;height:38px;"><div class="wallet-clasp-stud"></div></div>' +
            '</div>' +
          '</div>' +
          '<p style="font-size:13px;color:var(--champagne);text-align:center;">Showing <strong>' + progLen + '</strong> semester cards for ' + esc(d.profile.branch || 'your degree') + '.</p>' +
        '</div>' +

        '<div class="semester-cards-grid">' +
          Array.from({ length: progLen }, (_, i) => i + 1).map((sem) => {
            const sum = calcSemSummary(sem);
            return (
              '<div class="sem-card ' + (sem === selectedSem ? 'active' : '') + '" data-sem-card="' + sem + '" role="button" tabindex="0">' +
                '<div class="sem-card-head">' +
                  '<div><div class="sem-card-label">' + esc(sum.academicYear) + '</div><div class="sem-card-title">Semester ' + sem + '</div></div>' +
                  '<span class="badge ' + (sem === selectedSem ? 'badge-champagne' : (sum.status === 'Active' ? 'badge-burgundy' : '')) + '">' + esc(sum.status) + '</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill" style="width:' + sum.completion + '%;"></div></div>' +
                '<div class="sem-card-metrics">' +
                  '<div class="sem-card-meta"><strong>' + sum.subjects.length + '</strong>Subjects</div>' +
                  '<div class="sem-card-meta"><strong>' + (sum.sgpa || '—') + '</strong>SGPA</div>' +
                  '<div class="sem-card-meta"><strong>' + (sum.attPct === null ? '—' : sum.attPct + '%') + '</strong>Attendance</div>' +
                  '<div class="sem-card-meta"><strong>' + sum.resourcesCount + '</strong>Resources</div>' +
                '</div>' +
                '<div style="font-size:12px;opacity:0.85;">' + window.SW.plural(sum.pendingAssign, 'pending assignment') + '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<div><h3>Semester ' + selectedSem + ' Subject Library</h3><span class="field-hint">' + window.SW.plural(activeSum.subjects.length, 'subject') + ' • ' + window.SW.plural(activeSum.resourcesCount, 'resource') + '</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-outline btn-sm" data-nav="library">Open Files</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="semAddSubjBtn">+ Add Subject</button>' +
          '</div>' +
        '</div>' +
        (activeSum.subjects.length
          ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Code</th><th>Credits</th><th>Attendance</th><th>Grade</th><th>Actions</th></tr></thead><tbody>' +
            activeSum.subjects.map((s) => {
              const pct = s.conducted > 0 ? Math.round((s.attended / s.conducted) * 100) : null;
              return '<tr>' +
                '<td><strong>' + esc(s.name) + '</strong></td>' +
                '<td>' + esc(s.code || '—') + '</td>' +
                '<td>' + esc(s.credits) + '</td>' +
                '<td>' + (pct === null ? '—' : pct + '% (' + s.attended + '/' + s.conducted + ')') + '</td>' +
                '<td>' + (s.grade ? '<span class="badge">' + esc(s.grade) + ' (' + esc(s.gradePoint) + ')</span>' : '—') + '</td>' +
                '<td><button type="button" class="btn btn-ghost btn-sm" data-edit-subj="' + esc(s.id) + '">Edit</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-subj="' + esc(s.id) + '">Delete</button></td>' +
              '</tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="empty-state"><h4>No subjects in Semester ' + selectedSem + ' yet</h4><p>Add your subjects to unlock attendance tracking, SGPA calculations, and semester progress.</p><button type="button" class="btn btn-primary btn-sm" id="emptySemAddBtn">Add First Subject</button></div>') +
      '</div>';

    const toggleWallet = () => {
      walletOpen = !walletOpen;
      mount.querySelector('#dashWalletScene')?.classList.toggle('wallet-open', walletOpen);
      mount.querySelector('#walletToggleBtn').textContent = walletOpen ? 'Close Wallet' : 'Open Wallet';
    };
    mount.querySelector('#walletToggleBtn').onclick = toggleWallet;
    mount.querySelector('#dashLeatherWallet').onclick = toggleWallet;

    const addHandler = () => openSubjectModal(selectedSem, null, (sem) => { selectedSem = sem; render(mount); });
    mount.querySelector('#walletAddSubjectBtn').onclick = addHandler;
    mount.querySelector('#semAddSubjBtn').onclick = addHandler;
    mount.querySelector('#emptySemAddBtn')?.addEventListener('click', addHandler);

    mount.querySelectorAll('[data-sem-card]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedSem = Number(card.getAttribute('data-sem-card'));
        render(mount);
        const fresh = mount.querySelector('[data-sem-card="' + selectedSem + '"]');
        if (window.SW_Anim && fresh) window.SW_Anim.grabElement(fresh);
      });
    });

    mount.querySelectorAll('[data-edit-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subj = window.SW.data.subjects.find((x) => x.id === btn.getAttribute('data-edit-subj'));
        if (subj) openSubjectModal(subj.semester, subj, (sem) => { selectedSem = sem; render(mount); });
      });
    });

    mount.querySelectorAll('[data-del-subj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-subj');
        window.SW.confirmDialog('Delete subject?', 'This removes the subject from your wallet, attendance, and GPA calculations.', () => {
          window.SW.data.subjects = window.SW.data.subjects.filter((x) => x.id !== id);
          window.SW.save();
          render(mount);
        }, 'Delete');
      });
    });
  }

  window.SW_Wallet = {
    render: render,
    openSubjectModal: openSubjectModal
  };
})();
