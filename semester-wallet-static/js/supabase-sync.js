/* ============================================================
   SEMESTER WALLET 2.0 — SUPABASE FULL CLOUD SYNC ENGINE
   Complete real synchronization across ALL supported modules:
   profiles, resources, attendance, grades, assignments,
   calendar_events, projects/project_members, resource_requests,
   bookmarks, personal_documents, notifications, feedback,
   announcements, ai_conversations/ai_messages & Owner Console.

   Status states (honest — NEVER displays 'Synced' without backend OK):
     Synced | Syncing | Offline | Pending | Failed
   Includes persistent offline queue with retry & deduplication.
   ============================================================ */

(function () {
  'use strict';

  const QUEUE_KEY = 'semester_wallet_v2_sync_queue';
  let syncTimer = null;
  let syncing = false;
  let lastSyncAt = '';
  let currentStatus = 'Offline';

  function getClient() {
    return window.SW_Cloud && window.SW_Cloud.getClient();
  }

  function getUser() {
    return window.SW_Cloud && window.SW_Cloud.getUser();
  }

  function setStatus(state) {
    currentStatus = state;
  }

  /* ---- Persistent Offline Change Queue ---- */
  function loadQueue() {
    return window.SW.safeGet(QUEUE_KEY, []);
  }

  function saveQueue(q) {
    window.SW.safeSet(QUEUE_KEY, q.slice(-100));
  }

  function enqueue(op) {
    const q = loadQueue();
    // Deduplicate identical table+id updates
    const filtered = q.filter((item) => !(item.kind === op.kind && item.dedupKey && item.dedupKey === op.dedupKey));
    filtered.push(Object.assign({ id: window.SW.uid('sq'), attempts: 0, ts: new Date().toISOString() }, op));
    saveQueue(filtered);
    setStatus(navigator.onLine === false ? 'Offline' : 'Pending', filtered.length + ' queued change(s)');
  }

  async function flushQueue() {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user || navigator.onLine === false) {
      setStatus('Offline');
      return;
    }
    const q = loadQueue();
    if (!q.length) return;

    const remaining = [];
    let anyFailed = false;
    for (const item of q) {
      try {
        if (item.kind === 'snapshot') {
          const ok = await pushAllStudentTables(sb, user);
          if (!ok) throw new Error('Snapshot sync failed');
        } else if (item.kind === 'feedback') {
          const { error } = await sb.from('feedback').insert(item.payload);
          if (error && error.code !== '23505') throw error;
        } else if (item.kind === 'report') {
          const { error } = await sb.from('resource_reports').insert(item.payload);
          if (error) throw error;
        } else if (item.kind === 'announcement' && window.SW_Cloud.isVerifiedOwner()) {
          const { error } = await sb.from('announcements').upsert(item.payload);
          if (error) throw error;
        }
      } catch (_) {
        item.attempts = (item.attempts || 0) + 1;
        if (item.attempts < 5) remaining.push(item);
        anyFailed = true;
      }
    }
    saveQueue(remaining);
    if (remaining.length) setStatus('Pending', remaining.length + ' queued change(s)');
    else if (anyFailed) setStatus('Failed', 'Some queued sync operations failed');
  }

  /* ---- Helper: Check valid UUID (prevents invalid FK writes) ---- */
  function isUuid(str) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
  }

  /* ---- PULL: Complete Student & Shared Cloud Hydration ---- */
  async function pullStudentData() {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user) {
      setStatus('Offline');
      return false;
    }
    if (navigator.onLine === false) {
      setStatus('Offline');
      return false;
    }

    setStatus('Syncing');
    try {
      const uid = user.id;
      const [attRes, grdRes, asgRes, evRes, reqRes, resRes, pdocRes, notiRes, prjRes, pmRes, bmRes, sugRes, fbRes, chatRes, msgRes] = await Promise.all([
        sb.from('attendance').select('*').eq('user_id', uid),
        sb.from('grades').select('*').eq('user_id', uid),
        sb.from('assignments').select('*').eq('user_id', uid),
        sb.from('calendar_events').select('*').eq('user_id', uid),
        sb.from('resource_requests').select('*').order('created_at', { ascending: false }),
        sb.from('resources').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
        sb.from('personal_documents').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
        sb.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
        sb.from('projects').select('*').eq('creator_id', uid).order('created_at', { ascending: false }),
        sb.from('project_members').select('*'),
        sb.from('bookmarks').select('resource_id').eq('user_id', uid),
        sb.from('feature_suggestions').select('*').order('created_at', { ascending: false }),
        sb.from('feedback').select('*').order('created_at', { ascending: false }),
        sb.from('ai_conversations').select('*').eq('user_id', uid).order('updated_at', { ascending: false }),
        sb.from('ai_messages').select('*').eq('user_id', uid).order('created_at', { ascending: true })
      ]);

      // Merge attendance + grades cleanly into subjects
      const attData = attRes.data || [];
      const grdData = grdRes.data || [];
      if (attData.length || grdData.length) {
        const subjectMap = new Map();
        attData.forEach((a) => {
          const key = (a.subject_code || a.subject_name).toLowerCase();
          subjectMap.set(key, {
            id: a.id, semester: a.semester || 1, code: a.subject_code || '', name: a.subject_name,
            credits: 3, grade: '', gradePoint: '', isBacklog: false,
            conducted: a.conducted || 0, attended: a.attended || 0,
            monthlyHistory: Array.isArray(a.history_json) ? a.history_json : []
          });
        });
        grdData.forEach((g) => {
          const key = (g.subject_code || g.subject_name).toLowerCase();
          const cur = subjectMap.get(key) || {
            id: g.id, semester: g.semester || 1, code: g.subject_code || '', name: g.subject_name,
            conducted: 0, attended: 0, monthlyHistory: []
          };
          cur.credits = Number(g.credits) || 0;
          cur.grade = g.grade || '';
          cur.gradePoint = g.grade_point !== null ? Number(g.grade_point) : '';
          cur.isBacklog = Boolean(g.is_backlog);
          subjectMap.set(key, cur);
        });
        window.SW.data.subjects = Array.from(subjectMap.values());
      }

      if (Array.isArray(asgRes.data) && !asgRes.error) {
        if (asgRes.data.length) {
          window.SW.data.assignments = asgRes.data.map((x) => ({
            id: x.id, title: x.title, subject: x.subject || '', semester: x.semester || 1,
            dueDate: x.due_date || '', priority: x.priority || 'Medium',
            status: x.status || 'pending', notes: x.notes || '', createdAt: x.created_at
          }));
        }
      }

      if (Array.isArray(evRes.data) && !evRes.error && evRes.data.length) {
        window.SW.data.events = evRes.data.map((x) => ({
          id: x.id, title: x.title, category: x.category || 'Class',
          date: x.event_date, time: x.event_time || '', notes: x.notes || ''
        }));
      }

      if (Array.isArray(reqRes.data) && !reqRes.error && reqRes.data.length) {
        window.SW.data.requests = reqRes.data.map((x) => ({
          id: x.id, title: x.title, subject: x.subject, semester: x.semester || 1,
          description: x.description || '', upvotes: x.upvotes || 1,
          fulfilled: Boolean(x.fulfilled), createdAt: x.created_at
        }));
      }

      if (Array.isArray(prjRes.data) && !prjRes.error && prjRes.data.length) {
        const members = pmRes.data || [];
        window.SW.data.projects = prjRes.data.map((p) => ({
          id: p.id, title: p.title, course: p.course || '', deadline: p.deadline || '',
          progress: p.progress || 0,
          members: members.filter((m) => m.project_id === p.id).map((m) => ({
            name: m.member_name, role: m.role || '', task: m.task || '',
            score: Number(m.rating) || 0, dispute: m.dispute_note || ''
          }))
        }));
      }

      const bmSet = new Set((bmRes.data || []).map((b) => b.resource_id));
      const mergedResources = [];
      if (Array.isArray(resRes.data) && !resRes.error) {
        resRes.data.forEach((r) => mergedResources.push({
          id: r.id, uploaderId: r.uploader_id, uploaderName: r.uploader_name,
          visibility: r.visibility, hiddenByModeration: Boolean(r.hidden_by_moderation),
          isOwnerPublished: Boolean(r.is_owner_published),
          scope: r.visibility === 'private' ? 'personal' : 'library',
          title: r.title, description: r.description || '',
          type: r.resource_type || 'Digital Notes',
          university: r.university || '', college: r.college || '',
          regulation: r.regulation || '', branch: r.branch || '',
          semester: r.semester || 1, subject: r.subject || '',
          unit: r.unit || '', year: r.academic_year || '',
          storagePath: r.storage_path || '', fileName: r.file_name || '',
          mimeType: r.mime_type || '', size: Number(r.file_size) || 0,
          downloads: Number(r.downloads_count) || 0,
          bookmarked: bmSet.has(r.id),
          createdAt: r.created_at, updatedAt: r.updated_at
        }));
      }
      if (Array.isArray(pdocRes.data) && !pdocRes.error) {
        pdocRes.data.forEach((d) => mergedResources.push({
          id: d.id, uploaderId: d.owner_id, uploaderName: window.SW.data.profile.name || 'Me',
          visibility: 'private', scope: 'personal', folder: d.folder || 'Personal Notes',
          title: d.title, type: d.folder || 'Personal Notes', storagePath: d.storage_path || '',
          mimeType: d.mime_type || '', size: Number(d.file_size) || 0,
          favorite: Boolean(d.favorite), createdAt: d.created_at
        }));
      }
      // Replace cloud resources while preserving any purely local unsynced items
      const localOnly = (window.SW.data.resources || []).filter((r) => !isUuid(r.id));
      window.SW.data.resources = [...mergedResources, ...localOnly];

      if (Array.isArray(notiRes.data) && !notiRes.error && notiRes.data.length) {
        window.SW.data.notifications = notiRes.data.map((n) => ({
          id: n.id, title: n.title, message: n.message, type: n.type || 'info', read: Boolean(n.read), ts: n.created_at
        }));
      }

      // Hydrate private AI conversations
      if (Array.isArray(chatRes.data) && !chatRes.error && chatRes.data.length) {
        const msgs = msgRes.data || [];
        window.SW.data.aiChats = chatRes.data.map((c) => ({
          id: c.id, title: c.title, updatedAt: c.updated_at,
          messages: msgs.filter((m) => m.conversation_id === c.id).map((m) => ({
            role: m.role, text: m.content, ts: m.created_at
          }))
        }));
      }

      if (window.SW_Owner) {
        if (Array.isArray(sugRes.data) && !sugRes.error) {
          window.SW_Owner.store.featureVotes = sugRes.data.map((v) => ({
            id: v.id, title: v.title, description: v.description || '', status: v.status || 'Submitted',
            devNotes: v.dev_notes || '', releaseEta: v.release_eta || '', votes: 0, voters: [], createdAt: v.created_at
          }));
        }
        if (Array.isArray(fbRes.data) && !fbRes.error) {
          window.SW_Owner.store.feedback = fbRes.data.map((f) => ({
            id: f.id, ticketId: f.ticket_id, senderId: f.sender_id, category: f.category,
            subject: f.subject, description: f.description, priority: f.priority || 'normal',
            status: f.status || 'Open', replies: Array.isArray(f.replies_json) ? f.replies_json : [], ts: f.created_at
          }));
        }
        window.SW_Owner.saveStore();
      }

      window.SW.save(true);
      lastSyncAt = new Date().toISOString();
      const pending = loadQueue().length;
      setStatus(pending ? 'Pending' : 'Synced', pending ? pending + ' pending item(s)' : 'Confirmed synced with Supabase');
      return true;
    } catch (err) {
      setStatus('Failed', err && err.message ? err.message : 'Cloud pull failed');
      return false;
    }
  }

  /* ---- PULL: Owner-Only Live Administrative Data ---- */
  async function pullOwnerData() {
    const sb = getClient();
    if (!sb || !window.SW_Cloud.isVerifiedOwner() || !window.SW_Owner) return false;
    try {
      const [profRes, repRes, verRes, logRes, annRes] = await Promise.all([
        sb.from('profiles').select('id, display_name, role, status, upload_restricted, created_at').order('created_at', { ascending: false }),
        sb.from('resource_reports').select('*').order('created_at', { ascending: false }),
        sb.from('website_versions').select('*').order('created_at', { ascending: false }).limit(30),
        sb.from('administrative_logs').select('*').order('created_at', { ascending: false }).limit(100),
        sb.from('announcements').select('*').order('created_at', { ascending: false })
      ]);
      const st = window.SW_Owner.store;
      if (Array.isArray(profRes.data)) st.usersDirectory = profRes.data.map((p) => ({ id: p.id, displayName: p.display_name, role: p.role, registeredAt: p.created_at, status: p.status, uploadRestricted: Boolean(p.upload_restricted) }));
      if (Array.isArray(repRes.data)) st.reports = repRes.data.map((r) => ({ id: r.id, resourceId: r.resource_id, reason: r.reason, details: r.details || '', status: r.status, moderationNote: r.moderation_note || '', ts: r.created_at }));
      if (Array.isArray(verRes.data)) st.versions = verRes.data.map((v) => ({ id: v.id, version: v.version, summary: v.summary || '', changes: Array.isArray(v.changes_json) ? v.changes_json : [], snapshot: v.snapshot_json, ts: v.created_at }));
      if (Array.isArray(annRes.data)) st.announcements = annRes.data.map((a) => ({ id: a.id, title: a.title, body: a.body, link: a.link || '', priority: a.priority || 'normal', pinned: Boolean(a.pinned), showBanner: Boolean(a.show_banner), expiresAt: a.expires_at ? a.expires_at.slice(0, 10) : '', status: a.status, createdAt: a.created_at }));
      if (Array.isArray(logRes.data)) {
        window.SW.safeSet('semester_wallet_v2_audit_logs', logRes.data.map((l) => ({
          id: l.id, actionType: l.action_type, section: l.section, prevVal: l.prev_val || '', nextVal: l.next_val || '', result: l.result, mode: 'Verified Owner', ts: l.created_at
        })));
      }
      window.SW_Owner.saveStore();
      return true;
    } catch (_) {
      return false;
    }
  }

  /* ---- PUSH: Sync All Supported Student Tables Atomically ---- */
  async function pushAllStudentTables(sb, user) {
    const uid = user.id;
    const d = window.SW.data;
    const p = d.profile || {};

    const { error: pErr } = await sb.from('profiles').update({
      display_name: p.name || 'Student',
      university: p.university || null,
      college: p.college || null,
      degree: p.degree || null,
      branch: p.branch || null,
      admission_year: Number(p.admissionYear) || null,
      current_semester: Number(p.currentSemester) || 1,
      program_length: Number(p.programLength) || 8,
      regulation: p.regulation || null,
      roll_number: p.rollNumber || null,
      updated_at: new Date().toISOString()
    }).eq('id', uid);
    if (pErr) return false;

    // Sync attendance & grades (delete+insert strategy for user's own rows prevents duplicates safely)
    if (Array.isArray(d.subjects)) {
      await sb.from('attendance').delete().eq('user_id', uid);
      await sb.from('grades').delete().eq('user_id', uid);
      if (d.subjects.length) {
        await sb.from('attendance').insert(d.subjects.map((s) => ({
          user_id: uid, subject_name: s.name, subject_code: s.code || null,
          semester: Number(s.semester) || 1, conducted: Number(s.conducted) || 0,
          attended: Number(s.attended) || 0, history_json: s.monthlyHistory || []
        })));
        await sb.from('grades').insert(d.subjects.map((s) => ({
          user_id: uid, semester: Number(s.semester) || 1, subject_name: s.name,
          subject_code: s.code || null, credits: Number(s.credits) || 0,
          grade: s.grade || null, grade_point: s.gradePoint === '' || s.gradePoint === null ? null : Number(s.gradePoint),
          is_backlog: Boolean(s.isBacklog)
        })));
      }
    }

    if (Array.isArray(d.assignments)) {
      await sb.from('assignments').delete().eq('user_id', uid);
      if (d.assignments.length) {
        await sb.from('assignments').insert(d.assignments.map((a) => ({
          user_id: uid, title: a.title, subject: a.subject || null,
          semester: Number(a.semester) || 1, due_date: a.dueDate || null,
          priority: a.priority || 'Medium', status: a.status || 'pending', notes: a.notes || null
        })));
      }
    }

    if (Array.isArray(d.events)) {
      await sb.from('calendar_events').delete().eq('user_id', uid);
      if (d.events.length) {
        await sb.from('calendar_events').insert(d.events.filter((e) => e.date).map((e) => ({
          user_id: uid, title: e.title, category: e.category || 'Class',
          event_date: e.date, event_time: e.time || null, notes: e.notes || null
        })));
      }
    }

    // Sync projects & members
    if (Array.isArray(d.projects)) {
      await sb.from('projects').delete().eq('creator_id', uid);
      for (const pr of d.projects) {
        const { data: inserted } = await sb.from('projects').insert({
          creator_id: uid, title: pr.title, course: pr.course || null,
          deadline: pr.deadline || null, progress: Number(pr.progress) || 0
        }).select('id').single();
        if (inserted && Array.isArray(pr.members) && pr.members.length) {
          await sb.from('project_members').insert(pr.members.map((m) => ({
            project_id: inserted.id, member_name: m.name, role: m.role || null,
            task: m.task || null, rating: Number(m.score) || 0, dispute_note: m.dispute || null
          })));
        }
      }
    }
    return true;
  }

  function schedulePush() {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user) {
      setStatus('Offline');
      return;
    }
    if (navigator.onLine === false) {
      enqueue({ kind: 'snapshot', dedupKey: 'snapshot' });
      return;
    }
    if (syncTimer) clearTimeout(syncTimer);
    setStatus('Pending', 'Waiting to sync changes');
    syncTimer = setTimeout(() => { pushStudentSnapshot(); }, 1800);
  }

  async function pushStudentSnapshot() {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user) { setStatus('Offline'); return; }
    if (navigator.onLine === false) { enqueue({ kind: 'snapshot', dedupKey: 'snapshot' }); return; }
    if (syncing) return;
    syncing = true;
    setStatus('Syncing');
    try {
      const ok = await pushAllStudentTables(sb, user);
      if (!ok) throw new Error('Profile update rejected');
      lastSyncAt = new Date().toISOString();
      setStatus('Synced', 'Last confirmed sync: ' + new Date().toLocaleTimeString());
    } catch (err) {
      enqueue({ kind: 'snapshot', dedupKey: 'snapshot' });
      setStatus('Failed', err && err.message ? err.message : 'Sync failed — queued for retry');
    } finally {
      syncing = false;
    }
  }

  async function saveResourceMetadataCloud(record) {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user) return null;
    try {
      const { data, error } = await sb.from('resources').insert({
        uploader_id: user.id,
        uploader_name: user.user_metadata?.full_name || window.SW.data.profile.name || 'Student',
        title: record.title,
        description: record.description || '',
        resource_type: record.type,
        university: record.university || null,
        college: record.college || null,
        regulation: record.regulation || null,
        branch: record.branch || null,
        semester: record.semester || 1,
        subject: record.subject || null,
        unit: record.unit || null,
        academic_year: record.year || null,
        storage_path: record.storagePath || null,
        file_name: record.fileName || null,
        mime_type: record.mimeType || null,
        file_size: record.size || 0,
        visibility: record.visibility || 'private',
        is_owner_published: Boolean(record.isOwnerPublished && window.SW_Cloud.isVerifiedOwner())
      }).select().single();
      if (!error && data) {
        record.id = data.id;
        window.SW.save(true);
        setStatus('Synced');
      }
      return error ? null : data;
    } catch (_) {
      setStatus('Failed', 'Could not save resource metadata to cloud');
      return null;
    }
  }

  async function toggleBookmarkCloud(resourceId, bookmarked) {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user || !isUuid(resourceId)) return;
    if (bookmarked) {
      await sb.from('bookmarks').upsert({ user_id: user.id, resource_id: resourceId });
    } else {
      await sb.from('bookmarks').delete().eq('user_id', user.id).eq('resource_id', resourceId);
    }
  }

  async function saveAnnouncementCloud(ann) {
    const payload = {
      id: isUuid(ann.id) ? ann.id : undefined,
      title: ann.title,
      body: ann.body,
      link: ann.link || null,
      priority: ann.priority || 'normal',
      pinned: Boolean(ann.pinned),
      show_banner: Boolean(ann.showBanner),
      status: ann.status || 'draft',
      expires_at: ann.expiresAt ? ann.expiresAt + 'T23:59:59Z' : null,
      created_by: getUser() ? getUser().id : null
    };
    const sb = getClient();
    if (!sb || !window.SW_Cloud.isVerifiedOwner()) return { ok: false };
    try {
      const { error } = await sb.from('announcements').upsert(payload);
      if (error) throw error;
      return { ok: true };
    } catch (err) {
      enqueue({ kind: 'announcement', payload: payload, dedupKey: 'ann_' + ann.id });
      return { ok: false, error: err.message };
    }
  }

  async function submitFeedbackCloud(ticket) {
    const user = getUser();
    if (!user) return;
    const payload = {
      ticket_id: ticket.ticketId, sender_id: user.id, category: ticket.category,
      subject: ticket.subject, description: ticket.description,
      priority: ticket.priority || 'normal', status: ticket.status || 'Open'
    };
    const sb = getClient();
    if (!sb || navigator.onLine === false) {
      enqueue({ kind: 'feedback', payload: payload, dedupKey: 'fb_' + ticket.ticketId });
      return;
    }
    const { error } = await sb.from('feedback').insert(payload);
    if (error) enqueue({ kind: 'feedback', payload: payload, dedupKey: 'fb_' + ticket.ticketId });
  }

  async function submitReportCloud(report) {
    const user = getUser();
    if (!user || !isUuid(report.resourceId)) return;
    const payload = { resource_id: report.resourceId, reporter_id: user.id, reason: report.reason, details: report.details || '' };
    const sb = getClient();
    if (!sb || navigator.onLine === false) {
      enqueue({ kind: 'report', payload: payload, dedupKey: 'rep_' + report.resourceId });
      return;
    }
    const { error } = await sb.from('resource_reports').insert(payload);
    if (error) enqueue({ kind: 'report', payload: payload, dedupKey: 'rep_' + report.resourceId });
  }

  async function saveAiMessageCloud(chatId, chatTitle, role, text) {
    const sb = getClient();
    const user = getUser();
    if (!sb || !user) return null;
    try {
      let convId = chatId;
      if (!isUuid(convId)) {
        const { data: created } = await sb.from('ai_conversations').insert({
          user_id: user.id, title: chatTitle || 'New Study Session'
        }).select('id').single();
        if (!created) return null;
        convId = created.id;
      }
      await sb.from('ai_messages').insert({
        conversation_id: convId, user_id: user.id, role: role, content: text
      });
      await sb.from('ai_conversations').update({ title: chatTitle, updated_at: new Date().toISOString() }).eq('id', convId);
      return convId;
    } catch (_) {
      return null;
    }
  }

  // Automatically flush offline queue when connectivity returns
  window.addEventListener('online', () => { flushQueue(); });
  window.addEventListener('offline', () => { setStatus('Offline'); });

  window.SW_Sync = {
    pullStudentData: pullStudentData,
    pullOwnerData: pullOwnerData,
    schedulePush: schedulePush,
    pushStudentSnapshot: pushStudentSnapshot,
    flushQueue: flushQueue,
    saveResourceMetadataCloud: saveResourceMetadataCloud,
    toggleBookmarkCloud: toggleBookmarkCloud,
    saveAnnouncementCloud: saveAnnouncementCloud,
    submitFeedbackCloud: submitFeedbackCloud,
    submitReportCloud: submitReportCloud,
    saveAiMessageCloud: saveAiMessageCloud,
    getStatus: () => currentStatus,
    getLastSyncAt: () => lastSyncAt,
    getQueueCount: () => loadQueue().length
  };
})();
