/* ============================================================
   SEMESTER WALLET 2.0 — ACADEMIC CALENDAR & TIMETABLE
   Daily, Weekly, Monthly views, all 11 academic categories,
   synced assignment/exam deadlines, and countdowns.
   ============================================================ */

(function () {
  'use strict';

  const CATEGORIES = [
    'Class', 'Examination', 'Assignment', 'Lab Submission', 'Project Review',
    'Workshop', 'Hackathon', 'Competition', 'Internship', 'Holiday', 'Personal Reminder'
  ];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  let viewMode = 'month';
  let cursor = new Date();

  function allEvents() {
    const d = window.SW.data;
    const out = (d.events || []).map((e) => ({ id: e.id, title: e.title, category: e.category, date: e.date, time: e.time, notes: e.notes, source: 'event' }));
    (d.assignments || []).filter((a) => a.status !== 'completed' && a.dueDate).forEach((a) => {
      out.push({ id: a.id, title: a.title, category: 'Assignment', date: a.dueDate, time: '', notes: a.subject, source: 'assignment' });
    });
    (d.exams || []).filter((ex) => ex.date).forEach((ex) => {
      out.push({ id: ex.id, title: ex.subject + ' Exam', category: 'Examination', date: ex.date, time: '', notes: '', source: 'exam' });
    });
    return out;
  }

  function renderMonthGrid(events) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const first = new Date(y, m, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday start
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const today = window.SW.todayISO();
    const esc = window.SW.esc;

    let html = '<div class="calendar-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => '<div class="calendar-dow">' + d + '</div>').join('');
    for (let i = 0; i < startOffset; i++) html += '<div class="calendar-cell other-month"></div>';
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const dayEvents = events.filter((e) => e.date === iso);
      html += '<div class="calendar-cell ' + (iso === today ? 'today' : '') + '" data-cal-date="' + iso + '">' +
        '<span class="cal-day-num">' + day + '</span>' +
        dayEvents.slice(0, 2).map((e) => '<span class="cal-event-dot" title="' + esc(e.title) + '">' + esc(e.title) + '</span>').join('') +
        (dayEvents.length > 2 ? '<span style="font-size:10px;color:var(--text-muted);">+' + (dayEvents.length - 2) + ' more</span>' : '') +
      '</div>';
    }
    html += '</div>';
    return html;
  }

  function render(mount) {
    const esc = window.SW.esc;
    const events = allEvents();
    const monthLabel = cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const today = window.SW.todayISO();
    const upcoming = events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
    const tt = window.SW.data.timetable || [];

    let calBody = '';
    if (viewMode === 'month') {
      calBody = renderMonthGrid(events);
    } else if (viewMode === 'week') {
      calBody = '<div class="grid-2">' + DAYS.map((day) => {
        const cls = tt.filter((t) => t.day === day);
        return '<div class="item-row" style="align-items:flex-start;flex-direction:column;"><strong>' + day + '</strong>' +
          (cls.length ? cls.map((c) => '<span class="field-hint">' + esc(c.start) + ' • ' + esc(c.subject) + (c.room ? ' (' + esc(c.room) + ')' : '') + '</span>').join('') : '<span class="field-hint">Free day</span>') + '</div>';
      }).join('') + '</div>';
    } else {
      const todayEv = events.filter((e) => e.date === today);
      calBody = todayEv.length
        ? '<div class="item-list">' + todayEv.map((e) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(e.title) + '</strong><span>' + esc(e.category) + (e.time ? ' • ' + esc(e.time) : '') + '</span></div></div>').join('') + '</div>'
        : '<div class="empty-state"><p>No events scheduled for today (' + window.SW.formatDate(today) + ').</p></div>';
    }

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Academic Calendar</h2><p>Manage timetables, examinations, hackathons, workshops, holidays, and synced deadlines.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="addTtBtn">+ Timetable Slot</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="addEvBtn">+ Add Event</button>' +
        '</div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:20px;">' +
        '<div class="card-head" style="flex-wrap:wrap;">' +
          '<div style="display:flex;align-items:center;gap:8px;"><button type="button" class="icon-btn" id="calPrevBtn">‹</button><h3 style="min-width:150px;text-align:center;">' + esc(monthLabel) + '</h3><button type="button" class="icon-btn" id="calNextBtn">›</button></div>' +
          '<div style="display:flex;gap:6px;">' +
            [['day', 'Daily'], ['week', 'Weekly Timetable'], ['month', 'Monthly']].map(([k, l]) => '<button type="button" class="tab-btn ' + (viewMode === k ? 'active' : '') + '" data-cal-view="' + k + '">' + l + '</button>').join('') +
          '</div>' +
        '</div>' +
        calBody +
      '</div>' +
      '<div class="card"><div class="card-head"><h3>Upcoming Deadlines &amp; Events</h3></div>' +
        (upcoming.length
          ? '<div class="item-list">' + upcoming.map((e) => {
              const du = window.SW.daysUntil(e.date);
              return '<div class="item-row"><div class="item-row-main"><strong>' + esc(e.title) + '</strong><span>' + esc(e.category) + ' • ' + window.SW.formatDate(e.date) + '</span></div>' +
                '<div style="display:flex;gap:8px;align-items:center;"><span class="badge ' + (du <= 2 ? 'badge-danger' : 'badge-warn') + '">' + (du === 0 ? 'Today' : du + 'd left') + '</span>' +
                (e.source === 'event' ? '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-ev="' + esc(e.id) + '">Del</button>' : '') + '</div></div>';
            }).join('') + '</div>'
          : '<div class="empty-state"><p>Nothing upcoming yet — add exams, events, or assignments.</p></div>') +
      '</div>';

    mount.querySelector('#calPrevBtn').onclick = () => { cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1); render(mount); };
    mount.querySelector('#calNextBtn').onclick = () => { cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1); render(mount); };
    mount.querySelectorAll('[data-cal-view]').forEach((b) => b.onclick = () => { viewMode = b.getAttribute('data-cal-view'); render(mount); });

    const openEv = (defaultDate) => {
      window.SW.openModal('Add Calendar Event',
        '<form id="evForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Title *</label><input id="evTitle" class="input" required></div>' +
          '<div class="field"><label>Category</label><select id="evCat" class="select">' + CATEGORIES.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select></div>' +
          '<div class="field"><label>Date *</label><input id="evDate" type="date" class="input" value="' + (defaultDate || today) + '" required></div>' +
          '<div class="field"><label>Time</label><input id="evTime" type="time" class="input"></div>' +
          '<div class="field"><label>Notes</label><input id="evNotes" class="input"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="evCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#evCancel').onclick = close;
          root.querySelector('#evForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.events.push({ id: window.SW.uid('evt'), title: root.querySelector('#evTitle').value.trim(), category: root.querySelector('#evCat').value, date: root.querySelector('#evDate').value, time: root.querySelector('#evTime').value, notes: root.querySelector('#evNotes').value.trim() });
            window.SW.save(); close(); render(mount);
          });
        }});
    };
    mount.querySelector('#addEvBtn').onclick = () => openEv(today);
    mount.querySelectorAll('[data-cal-date]').forEach((cell) => cell.onclick = () => openEv(cell.getAttribute('data-cal-date')));

    mount.querySelector('#addTtBtn').onclick = () => {
      window.SW.openModal('Add Timetable Class',
        '<form id="ttForm" class="form-grid">' +
          '<div class="field"><label>Day</label><select id="ttDay" class="select">' + DAYS.map((d) => '<option>' + d + '</option>').join('') + '</select></div>' +
          '<div class="field"><label>Subject *</label><input id="ttSubj" class="input" required></div>' +
          '<div class="field"><label>Start Time</label><input id="ttStart" type="time" class="input" value="09:00"></div>' +
          '<div class="field"><label>Room / Lab</label><input id="ttRoom" class="input" placeholder="Room 204"></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="ttCancel">Cancel</button><button type="submit" class="btn btn-primary">Add Class</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#ttCancel').onclick = close;
          root.querySelector('#ttForm').addEventListener('submit', (e) => {
            e.preventDefault();
            window.SW.data.timetable.push({ id: window.SW.uid('tt'), day: root.querySelector('#ttDay').value, subject: root.querySelector('#ttSubj').value.trim(), start: root.querySelector('#ttStart').value, room: root.querySelector('#ttRoom').value.trim() });
            window.SW.save(); close(); render(mount);
          });
        }});
    };

    mount.querySelectorAll('[data-del-ev]').forEach((b) => b.onclick = () => {
      window.SW.data.events = window.SW.data.events.filter((x) => x.id !== b.getAttribute('data-del-ev'));
      window.SW.save(); render(mount);
    });
  }

  window.SW_Calendar = { render: render };
})();
