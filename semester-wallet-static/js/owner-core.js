/* ============================================================
   SEMESTER WALLET 2.0 — OWNER CORE, PERMISSIONS & MODE ENGINE
   Enforces:
   - Strictly TWO roles: OWNER and STUDENT (all signups = STUDENT)
   - NO hardcoded owner passwords or credentials in frontend JS
   - NO localStorage privilege escalation (ignores spoofed flags)
   - 3 strict states: STUDENT_NORMAL | OWNER_VIEW | OWNER_EDIT
   - Always resets to OWNER_VIEW on refresh/logout/new login
   - Explicit draft -> preview diff -> publish with backup
   - Inactivity auto-exit from Edit Mode (preserving drafts)
   - Real error capture & aggregated privacy-safe metrics
   ============================================================ */

(function () {
  'use strict';

  const OWNER_STORE_KEY = 'semester_wallet_v2_owner_config';
  const AUDIT_STORE_KEY = 'semester_wallet_v2_audit_logs';
  const ANALYTICS_STORE_KEY = 'semester_wallet_v2_agg_analytics';
  const ERRORS_STORE_KEY = 'semester_wallet_v2_health_errors';

  /* ---- Runtime-ONLY Security State (NEVER trusts LocalStorage) ---- */
  let _currentMode = 'STUDENT_NORMAL'; // 'STUDENT_NORMAL' | 'OWNER_VIEW' | 'OWNER_EDIT'
  let _testingModeActive = false;
  let _editInactivityTimer = null;
  let _editTimeoutMinutes = 15;
  let _lastPublishedVersion = 1;
  let _undoStack = [];
  let _redoStack = [];
  let _reauthVerifiedUntil = 0;

  /* ---- Default Public Website Content (Safe Plain Text / Approved URLs) ---- */
  const DEFAULT_CONTENT = {
    app_name: 'SEMESTER WALLET',
    app_category: 'Academic Intelligence',
    hero_eyebrow: 'Academic Intelligence • 2.0',
    hero_heading: 'Your Entire Degree. In One Wallet.',
    hero_tagline: 'Your semester ends. Your knowledge stays.',
    hero_cta_primary: 'Open My Wallet →',
    hero_cta_primary_dest: '#login',
    hero_cta_secondary: 'Explore Features',
    welcome_message: 'Your academic workspace is ready. Track every semester cleanly.',
    features_heading: 'One Precision Academic Workspace',
    features_subtitle: 'Designed to open directly from your device with zero setup and no clutter.',
    about_heading: 'Academic Inheritance',
    about_subtitle: 'Your semester ends. Your knowledge stays—ready to guide the next batch.',
    contact_heading: 'Open Your Degree Wallet Today',
    contact_description: 'Start with a private offline profile in seconds. Export, back up, or connect optional cloud synchronization whenever you need cross-device access.',
    contact_email: '',
    footer_copyright: '© 2026 Semester Wallet. Academic Intelligence.',
    footer_note: 'Pure Static Web App — No Build Tools Required.',
    empty_state_notice: 'No records added yet. Add your first item to get started.',
    dashboard_announcement: '',
    public_notice: '',
    privacy_policy: 'Personal documents remain strictly private to the original uploader. Local profiles store salted password hashes and never persist raw passwords.',
    terms_text: 'Use Semester Wallet responsibly. Shared resources must respect copyright and academic integrity.',
    help_text: 'Use My Wallet to organize semesters, Academic Library to store files, and Settings to export JSON backups.',
    maintenance_message: 'We are performing brief scheduled maintenance to keep Semester Wallet running smoothly. Your academic records remain completely safe.'
  };

  /* ---- Default Managed Feature List (24 Features — No Theme/Academic Structure Controls) ---- */
  const DEFAULT_FEATURES = [
    { key: 'library', name: 'Academic Library', nav: 'library', status: 'Enabled', desc: 'Notes, textbooks, manuals, and shared resources.', message: '', schedule: '' },
    { key: 'wallet', name: 'Semester Wallet', nav: 'wallet', status: 'Enabled', desc: 'Interactive degree wallet and semester cards.', message: '', schedule: '' },
    { key: 'inheritance', name: 'Academic Inheritance', nav: 'library', status: 'Enabled', desc: 'Batch archive sharing for future students.', message: '', schedule: '' },
    { key: 'papers', name: 'Previous Question Papers', nav: 'papers', status: 'Enabled', desc: 'Question papers and historical topic trend analysis.', message: '', schedule: '' },
    { key: 'exam', name: 'Smart Exam Mode', nav: 'exam', status: 'Enabled', desc: 'Study plans, flashcards, quizzes, and Pomodoro timer.', message: '', schedule: '' },
    { key: 'lab', name: 'Laboratory Wallet', nav: 'lab', status: 'Enabled', desc: 'Experiment records, diagrams, tables, and viva notes.', message: '', schedule: '' },
    { key: 'attendance', name: 'Attendance Tracker', nav: 'attendance', status: 'Enabled', desc: 'Class logs, recovery projections, and alerts.', message: '', schedule: '' },
    { key: 'sgpa', name: 'SGPA Calculator', nav: 'calculator', status: 'Enabled', desc: 'Semester-wise credit-weighted GPA calculator.', message: '', schedule: '' },
    { key: 'cgpa', name: 'CGPA Calculator', nav: 'calculator', status: 'Enabled', desc: 'Cumulative degree GPA and target planner.', message: '', schedule: '' },
    { key: 'pdftools', name: 'PDF Tools', nav: 'pdftools', status: 'Enabled', desc: 'A4 print studio, diagram layouts, and optional pdf-lib.', message: '', schedule: '' },
    { key: 'documents', name: 'Personal Document Wallet', nav: 'documents', status: 'Enabled', desc: 'Private vault for certificates, marksheets, and resumes.', message: '', schedule: '' },
    { key: 'projects', name: 'Project Management', nav: 'projects', status: 'Enabled', desc: 'Team tasks, deliverables, and contribution ratings.', message: '', schedule: '' },
    { key: 'requests', name: 'Resource Requests', nav: 'requests', status: 'Enabled', desc: 'Request missing academic materials and upvote needs.', message: '', schedule: '' },
    { key: 'calendar', name: 'Academic Calendar', nav: 'calendar', status: 'Enabled', desc: 'Timetable, deadlines, exams, and event views.', message: '', schedule: '' },
    { key: 'notifications', name: 'Notifications', nav: 'notifications', status: 'Enabled', desc: 'Activity alerts and achievement badge updates.', message: '', schedule: '' },
    { key: 'ai', name: 'Semester AI', nav: 'ai', status: 'Enabled', desc: 'Optional secure Gemini backend assistant.', message: '', schedule: '' },
    { key: 'contributions', name: 'Community Contributions', nav: 'library', status: 'Enabled', desc: 'Voluntary batch archive contributions.', message: '', schedule: '' },
    { key: 'badges', name: 'Achievement Badges', nav: 'notifications', status: 'Enabled', desc: 'Contribution and completion badges.', message: '', schedule: '' },
    { key: 'leaderboards', name: 'Leaderboards', nav: 'notifications', status: 'Coming Soon', desc: 'Verified community contribution rankings.', message: 'Coming soon when cloud backend is connected.', schedule: '' },
    { key: 'uploads', name: 'File Uploads', nav: 'uploads', status: 'Enabled', desc: 'Allow users to upload supported academic files.', message: '', schedule: '' },
    { key: 'downloads', name: 'File Downloads', nav: 'library', status: 'Enabled', desc: 'Allow downloading shared and own documents.', message: '', schedule: '' },
    { key: 'registration', name: 'Registration', nav: 'register', status: 'Enabled', desc: 'New student account creation.', message: '', schedule: '' },
    { key: 'feedback', name: 'Feedback System', nav: 'community', status: 'Enabled', desc: 'Bug reports, feature voting, and support tickets.', message: '', schedule: '' },
    { key: 'maintenance', name: 'Maintenance Mode', nav: 'owner', status: 'Disabled', desc: 'Show scheduled maintenance screen to students.', message: '', schedule: '' }
  ];

  const DEFAULT_SECTIONS = [
    { id: 'features', label: 'Features Grid', visible: true, order: 1 },
    { id: 'about', label: 'Academic Inheritance', visible: true, order: 2 },
    { id: 'contact', label: 'Get Started / Contact', visible: true, order: 3 }
  ];

  function createDefaultOwnerStore() {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      published: {
        content: Object.assign({}, DEFAULT_CONTENT),
        features: DEFAULT_FEATURES.map((f) => Object.assign({}, f)),
        sections: DEFAULT_SECTIONS.map((s) => Object.assign({}, s)),
        customPages: [] // { id, title, slug, body, publishedAt, hidden }
      },
      draft: null, // null when clean; { content, features, sections, customPages, baseVersion, savedAt }
      versions: [], // Time Machine snapshots: { id, version, ts, summary, changes: [{ key, oldVal, newVal }], snapshot }
      announcements: [], // { id, title, body, link, priority, pinned, showBanner, audience, publishAt, expiresAt, status: 'draft'|'scheduled'|'published'|'archived', reads, createdAt }
      reports: [],       // { id, resourceId, resourceTitle, uploaderName, reason, details, reporterName, status: 'open'|'hidden'|'dismissed'|'corrected', moderationNote, ts }
      feedback: [],      // { id, ticketId, category, subject, description, senderName, priority, status: 'Open'|'Under Review'|'In Progress'|'Resolved'|'Closed', replies: [{ by, text, ts }], ts }
      featureVotes: [],  // { id, title, description, category, status, votes, voters: [], devNotes, releaseEta, createdAt }
      usersDirectory: [], // Privacy-safe metadata ONLY: { id, displayName, registeredAt, status: 'active'|'suspended', uploadRestricted, reason, publicContributions }
      ownerNotifications: [], // { id, title, message, priority: 'critical'|'important'|'info', read, snoozed, resolved, relatedSection, ts }
      recycleBin: [],    // Owner-created content ONLY (30-day default recovery): { id, itemType, label, data, deletedAt, expiresAt }
      recycleRetentionDays: 30,
      maintenance: {
        active: false,
        title: 'Scheduled Maintenance',
        message: 'Semester Wallet is undergoing brief maintenance. Your academic data is safe and untouched.',
        expectedEnd: '',
        notice: ''
      },
      aiSettings: {
        enabled: true,
        voiceEnabled: true,
        welcomeMessage: 'Ask academic questions, math steps, or code explanations.',
        suggestedQuestions: 'Explain recursion simply\nSummarize my revision plan\nCreate 5 viva questions',
        dailyLimitPerUser: 40,
        maintenanceMessage: 'Semester AI is temporarily paused for maintenance.',
        totalRequests: 0,
        failedRequests: 0
      },
      storageLimits: {
        maxUploadMB: 15,
        allowedFormats: 'pdf,docx,pptx,xlsx,jpg,jpeg,png,txt,c,cpp,py,java',
        warningThresholdPct: 80,
        totalQuotaMB: 500
      },
      securityPrefs: {
        editTimeoutMinutes: 15,
        twoFactorRequiredNote: false
      },
      backupMeta: {
        lastBackupAt: '',
        autoBackupBeforePublish: true
      }
    };
  }

  function loadOwnerStore() {
    const raw = window.SW.safeGet(OWNER_STORE_KEY, null);
    const base = createDefaultOwnerStore();
    if (!raw || typeof raw !== 'object') return base;
    const merged = Object.assign(base, raw);
    merged.published = Object.assign({}, base.published, raw.published || {});
    merged.published.content = Object.assign({}, DEFAULT_CONTENT, (raw.published && raw.published.content) || {});
    if (!Array.isArray(merged.published.features) || !merged.published.features.length) {
      merged.published.features = DEFAULT_FEATURES.map((f) => Object.assign({}, f));
    }
    merged.maintenance = Object.assign({}, base.maintenance, raw.maintenance || {});
    merged.aiSettings = Object.assign({}, base.aiSettings, raw.aiSettings || {});
    merged.storageLimits = Object.assign({}, base.storageLimits, raw.storageLimits || {});
    merged.securityPrefs = Object.assign({}, base.securityPrefs, raw.securityPrefs || {});
    _lastPublishedVersion = merged.version || 1;
    _editTimeoutMinutes = Number(merged.securityPrefs.editTimeoutMinutes) || 15;
    return merged;
  }

  const store = loadOwnerStore();

  function saveStore() {
    store.updatedAt = new Date().toISOString();
    window.SW.safeSet(OWNER_STORE_KEY, store);
  }

  /* ---- Sanitization (Prevents Unsafe HTML / JS Injection) ---- */
  function sanitizeText(val) {
    return String(val == null ? '' : val)
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim();
  }

  function sanitizeUrl(url) {
    const trimmed = String(url || '').trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('#') || trimmed.startsWith('mailto:') || /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  /* ---- Strict Audit Logs (Append-Only Record) ---- */
  function logAudit(actionType, section, prevVal, nextVal, result) {
    const logs = window.SW.safeGet(AUDIT_STORE_KEY, []);
    logs.unshift({
      id: window.SW.uid('aud'),
      actionType: sanitizeText(actionType),
      section: sanitizeText(section),
      prevVal: sanitizeText(String(prevVal == null ? '' : prevVal)).slice(0, 260),
      nextVal: sanitizeText(String(nextVal == null ? '' : nextVal)).slice(0, 260),
      result: result || 'Success',
      mode: hasOwnerAccess() ? 'Verified Owner' : 'Denied',
      ts: new Date().toISOString()
    });
    window.SW.safeSet(AUDIT_STORE_KEY, logs.slice(0, 300));
    if (window.SW_Cloud && window.SW_Cloud.isVerifiedOwner()) {
      window.SW_Cloud.logAdminActionCloud(actionType, section, prevVal, nextVal, result);
    }
  }

  function getAuditLogs() {
    return window.SW.safeGet(AUDIT_STORE_KEY, []);
  }

  /* ---- Privacy-Safe Aggregated Analytics (No Individual Browsing/AI/Private Queries) ---- */
  function getAnalytics() {
    const def = { pageViews: {}, featureUses: {}, zeroResultTerms: {}, uploadOk: 0, uploadFail: 0, dailyActive: {}, hourHits: {} };
    return Object.assign(def, window.SW.safeGet(ANALYTICS_STORE_KEY, {}));
  }

  function recordAggregate(kind, key) {
    const a = getAnalytics();
    const today = window.SW.todayISO();
    const hr = String(new Date().getHours()).padStart(2, '0');
    if (kind === 'page' && key) {
      a.pageViews[key] = (a.pageViews[key] || 0) + 1;
      a.dailyActive[today] = (a.dailyActive[today] || 0) + 1;
      a.hourHits[hr] = (a.hourHits[hr] || 0) + 1;
    } else if (kind === 'feature' && key) {
      a.featureUses[key] = (a.featureUses[key] || 0) + 1;
    } else if (kind === 'zero_search' && key) {
      const term = sanitizeText(key).toLowerCase().slice(0, 40);
      if (term.length >= 3) a.zeroResultTerms[term] = (a.zeroResultTerms[term] || 0) + 1;
    } else if (kind === 'upload_ok') {
      a.uploadOk = (a.uploadOk || 0) + 1;
    } else if (kind === 'upload_fail') {
      a.uploadFail = (a.uploadFail || 0) + 1;
    }
    window.SW.safeSet(ANALYTICS_STORE_KEY, a);
  }

  /* ---- Error Capture for Website Health Centre ---- */
  function recordHealthError(source, message) {
    const list = window.SW.safeGet(ERRORS_STORE_KEY, []);
    const msg = sanitizeText(message).slice(0, 220);
    const existing = list.find((e) => e.message === msg && e.source === source);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.lastSeen = new Date().toISOString();
    } else {
      list.unshift({
        id: window.SW.uid('err'),
        source: sanitizeText(source),
        message: msg,
        count: 1,
        firstSeen: new Date().toISOString(),
        lastSeen: new Date().toISOString()
      });
    }
    window.SW.safeSet(ERRORS_STORE_KEY, list.slice(0, 80));
  }

  function getHealthErrors() {
    return window.SW.safeGet(ERRORS_STORE_KEY, []);
  }

  function clearHealthErrors() {
    window.SW.safeSet(ERRORS_STORE_KEY, []);
  }

  /* ---- Owner Notifications ---- */
  function pushOwnerNotif(title, message, priority, relatedSection) {
    store.ownerNotifications.unshift({
      id: window.SW.uid('onot'),
      title: sanitizeText(title),
      message: sanitizeText(message),
      priority: priority || 'info',
      read: false,
      snoozed: false,
      resolved: false,
      relatedSection: relatedSection || 'dashboard',
      ts: new Date().toISOString()
    });
    store.ownerNotifications = store.ownerNotifications.slice(0, 100);
    saveStore();
  }

  /* ---- Strictly Verified Single Owner Check (Email + Server UUID) ---- */
  async function verifyBackendOwner() {
    if (!window.SW_Cloud || typeof window.SW_Cloud.verifyOwnerServerSide !== 'function') {
      return false;
    }
    return await window.SW_Cloud.verifyOwnerServerSide();
  }

  function hasOwnerAccess() {
    // ZERO local preview, ZERO offline owner access, ZERO localStorage trust.
    // Fails closed: ONLY verified thaneesh1910@gmail.com + matching server UUID.
    return Boolean(window.SW_Cloud && window.SW_Cloud.isVerifiedOwner() === true);
  }

  function isVerifiedBackend() {
    return hasOwnerAccess();
  }

  function resetOwnerState() {
    _currentMode = 'STUDENT_NORMAL';
    _testingModeActive = false;
    clearEditTimer();
  }

  /* ---- 3-State Mode Management ---- */
  function clearEditTimer() {
    if (_editInactivityTimer) {
      clearTimeout(_editInactivityTimer);
      _editInactivityTimer = null;
    }
  }

  function bumpEditActivity() {
    if (_currentMode !== 'OWNER_EDIT') return;
    clearEditTimer();
    const ms = Math.max(2, Number(store.securityPrefs.editTimeoutMinutes) || 15) * 60 * 1000;
    _editInactivityTimer = setTimeout(() => {
      if (_currentMode === 'OWNER_EDIT') {
        _currentMode = 'OWNER_VIEW';
        window.SW.toast('Edit Mode exited after inactivity. Your saved drafts remain intact.', 'warn');
        logAudit('Auto Exit Edit Mode', 'Security', 'OWNER_EDIT', 'OWNER_VIEW', 'Inactivity');
        if (window.SW_OwnerConsole) window.SW_OwnerConsole.refresh();
      }
    }, ms);
  }

  function enterOwnerViewMode() {
    if (!hasOwnerAccess()) return false;
    _currentMode = 'OWNER_VIEW';
    clearEditTimer();
    return true;
  }

  function enterOwnerEditMode() {
    if (!hasOwnerAccess()) return false;
    _currentMode = 'OWNER_EDIT';
    bumpEditActivity();
    logAudit('Entered Edit Mode', 'Owner Console', 'OWNER_VIEW', 'OWNER_EDIT', 'Success');
    return true;
  }

  function exitOwnerEditMode() {
    _currentMode = hasOwnerAccess() ? 'OWNER_VIEW' : 'STUDENT_NORMAL';
    clearEditTimer();
    logAudit('Exited Edit Mode', 'Owner Console', 'OWNER_EDIT', _currentMode, 'Success');
  }

  function getMode() {
    return _currentMode;
  }

  /* ---- Draft -> Preview Diff -> Publish -> Time Machine ---- */
  function ensureDraft() {
    if (!store.draft) {
      store.draft = {
        content: Object.assign({}, store.published.content),
        features: store.published.features.map((f) => Object.assign({}, f)),
        sections: store.published.sections.map((s) => Object.assign({}, s)),
        customPages: (store.published.customPages || []).map((p) => Object.assign({}, p)),
        baseVersion: store.version,
        savedAt: new Date().toISOString()
      };
    }
    return store.draft;
  }

  function pushUndoSnapshot() {
    const cur = store.draft ? JSON.parse(JSON.stringify(store.draft)) : null;
    _undoStack.push(cur);
    if (_undoStack.length > 20) _undoStack.shift();
    _redoStack = [];
  }

  function saveDraftContent(key, value) {
    if (_currentMode !== 'OWNER_EDIT') return false;
    pushUndoSnapshot();
    const d = ensureDraft();
    const clean = key.endsWith('_dest') ? (sanitizeUrl(value) || '#login') : sanitizeText(value);
    d.content[key] = clean;
    d.savedAt = new Date().toISOString();
    saveStore();
    bumpEditActivity();
    return true;
  }

  function saveDraftFeature(featureKey, updates) {
    if (_currentMode !== 'OWNER_EDIT') return false;
    pushUndoSnapshot();
    const d = ensureDraft();
    const f = d.features.find((x) => x.key === featureKey);
    if (!f) return false;
    if (updates.name !== undefined) f.name = sanitizeText(updates.name) || f.name;
    if (updates.status !== undefined) f.status = sanitizeText(updates.status);
    if (updates.message !== undefined) f.message = sanitizeText(updates.message);
    if (updates.schedule !== undefined) f.schedule = sanitizeText(updates.schedule);
    if (updates.hidden !== undefined) f.hidden = Boolean(updates.hidden);
    if (updates.order !== undefined) f.order = Number(updates.order) || 0;
    d.savedAt = new Date().toISOString();
    saveStore();
    bumpEditActivity();
    return true;
  }

  function undoDraft() {
    if (!_undoStack.length || _currentMode !== 'OWNER_EDIT') return false;
    _redoStack.push(store.draft ? JSON.parse(JSON.stringify(store.draft)) : null);
    store.draft = _undoStack.pop();
    saveStore();
    return true;
  }

  function redoDraft() {
    if (!_redoStack.length || _currentMode !== 'OWNER_EDIT') return false;
    _undoStack.push(store.draft ? JSON.parse(JSON.stringify(store.draft)) : null);
    store.draft = _redoStack.pop();
    saveStore();
    return true;
  }

  function computeDraftDiff() {
    const changes = [];
    if (!store.draft) return changes;
    const pub = store.published;
    const dr = store.draft;

    Object.keys(dr.content).forEach((k) => {
      if ((dr.content[k] || '') !== (pub.content[k] || '')) {
        changes.push({ type: 'content', key: k, label: k.replace(/_/g, ' '), oldVal: pub.content[k] || '', newVal: dr.content[k] || '' });
      }
    });

    dr.features.forEach((f) => {
      const orig = pub.features.find((x) => x.key === f.key);
      if (!orig) return;
      if (orig.status !== f.status || orig.name !== f.name || Boolean(orig.hidden) !== Boolean(f.hidden) || (orig.message || '') !== (f.message || '')) {
        changes.push({
          type: 'feature',
          key: f.key,
          label: 'Feature: ' + f.name,
          oldVal: orig.name + ' [' + orig.status + (orig.hidden ? ', Hidden' : '') + ']',
          newVal: f.name + ' [' + f.status + (f.hidden ? ', Hidden' : '') + ']'
        });
      }
    });

    (dr.sections || []).forEach((s) => {
      const orig = (pub.sections || []).find((x) => x.id === s.id);
      if (!orig || orig.visible !== s.visible || orig.order !== s.order) {
        changes.push({
          type: 'section',
          key: s.id,
          label: 'Section: ' + s.label,
          oldVal: orig ? (orig.visible ? 'Visible' : 'Hidden') + ' (#' + orig.order + ')' : 'None',
          newVal: (s.visible ? 'Visible' : 'Hidden') + ' (#' + s.order + ')'
        });
      }
    });

    if (JSON.stringify(dr.customPages || []) !== JSON.stringify(pub.customPages || [])) {
      changes.push({ type: 'pages', key: 'customPages', label: 'Informational Pages', oldVal: (pub.customPages || []).length + ' pages', newVal: (dr.customPages || []).length + ' pages' });
    }
    return changes;
  }

  function discardDraft() {
    store.draft = null;
    _undoStack = [];
    _redoStack = [];
    saveStore();
  }

  function publishDraft(description) {
    if (!hasOwnerAccess() || _currentMode !== 'OWNER_EDIT') return { ok: false, error: 'Must be in Edit Mode to publish.' };
    if (!store.draft) return { ok: false, error: 'No draft changes to publish.' };

    // Conflict detection against another tab/session modifying config
    const latest = window.SW.safeGet(OWNER_STORE_KEY, null);
    if (latest && latest.version && latest.version > _lastPublishedVersion) {
      return { ok: false, error: 'Conflict detected: another session published version ' + latest.version + '. Refresh before publishing.' };
    }

    const diff = computeDraftDiff();
    if (!diff.length) {
      store.draft = null;
      saveStore();
      return { ok: false, error: 'Draft matches published configuration.' };
    }

    // Automatic Time Machine backup BEFORE publishing
    if (store.backupMeta.autoBackupBeforePublish !== false) {
      store.versions.unshift({
        id: window.SW.uid('ver'),
        version: store.version,
        ts: new Date().toISOString(),
        summary: sanitizeText(description || ('Published ' + diff.length + ' change(s)')),
        changes: diff,
        snapshot: JSON.parse(JSON.stringify(store.published))
      });
      store.versions = store.versions.slice(0, 40);
      store.backupMeta.lastBackupAt = new Date().toISOString();
    }

    store.published = {
      content: Object.assign({}, store.draft.content),
      features: store.draft.features.map((f) => Object.assign({}, f)),
      sections: store.draft.sections.map((s) => Object.assign({}, s)),
      customPages: (store.draft.customPages || []).map((p) => Object.assign({}, p))
    };
    store.version = (store.version || 1) + 1;
    _lastPublishedVersion = store.version;
    store.draft = null;
    _undoStack = [];
    _redoStack = [];
    saveStore();

    logAudit('Published Changes', 'Website Config v' + store.version, 'v' + (store.version - 1), diff.map((c) => c.label).join(', '), 'Success');
    applyPublishedConfigToApp();
    // Synchronize published changes to Supabase Cloud & Realtime subscribers
    if (window.SW_Cloud && window.SW_Cloud.isVerifiedOwner()) {
      window.SW_Cloud.publishWebsiteStateToCloud(
        store.version,
        store.published,
        store.maintenance,
        description || ('Published ' + diff.length + ' change(s)'),
        diff
      ).then((r) => {
        if (!r.ok) window.SW.toast('Cloud sync warning: ' + (r.error || 'failed'), 'warn');
      });
    }
    return { ok: true, version: store.version, count: diff.length };
  }

  function restoreVersion(versionId) {
    if (!hasOwnerAccess()) return false;
    const v = store.versions.find((x) => x.id === versionId);
    if (!v || !v.snapshot) return false;
    // Save current before restoring
    store.versions.unshift({
      id: window.SW.uid('ver'),
      version: store.version,
      ts: new Date().toISOString(),
      summary: 'Auto-backup before restoring v' + v.version,
      changes: [],
      snapshot: JSON.parse(JSON.stringify(store.published))
    });
    store.published = JSON.parse(JSON.stringify(v.snapshot));
    store.version = (store.version || 1) + 1;
    _lastPublishedVersion = store.version;
    store.draft = null;
    saveStore();
    logAudit('Restored Version', 'Time Machine', 'Current', 'Version ' + v.version, 'Success');
    applyPublishedConfigToApp();
    return true;
  }

  /* ---- Owner Recycle Bin Helper ---- */
  function moveToOwnerRecycle(itemType, label, data) {
    const days = Number(store.recycleRetentionDays) || 30;
    const now = Date.now();
    store.recycleBin.unshift({
      id: window.SW.uid('rbin'),
      itemType: itemType,
      label: sanitizeText(label),
      data: data,
      deletedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString()
    });
    saveStore();
  }

  /* ---- Real Password Reauthentication for High-Impact Owner Actions ---- */
  function requireReauth(callback) {
    if (Date.now() < _reauthVerifiedUntil) {
      callback();
      return;
    }
    const cloudUser = window.SW_Cloud && window.SW_Cloud.getUser();
    if (!cloudUser || !window.SW_Cloud.isVerifiedOwner()) {
      window.SW.toast('Verified owner authentication is required for this action.', 'danger');
      return;
    }
    window.SW.openModal('Reauthenticate Owner Account',
      '<p style="font-size:14px;color:var(--text-secondary);margin-bottom:12px;">Enter your password for <strong>' + window.SW.esc(cloudUser.email) + '</strong> to authorize this sensitive administrative action.</p>' +
      '<div class="field"><label for="reauthPwInput">Account Password</label><input id="reauthPwInput" type="password" class="input" autocomplete="current-password" placeholder="Enter your password"></div>' +
      '<div id="reauthErr" class="field-error" hidden></div>' +
      '<div class="modal-footer"><button type="button" class="btn btn-outline" id="reCancel">Cancel</button><button type="button" class="btn btn-danger" id="reOk">Verify &amp; Continue</button></div>',
      {
        onMount: (root, close) => {
          root.querySelector('#reCancel').onclick = close;
          root.querySelector('#reOk').onclick = async () => {
            const pw = root.querySelector('#reauthPwInput').value;
            const errEl = root.querySelector('#reauthErr');
            errEl.hidden = true;
            if (!pw) {
              errEl.textContent = 'Please enter your account password.';
              errEl.hidden = false;
              return;
            }
            const res = await window.SW_Cloud.signInWithPassword(cloudUser.email, pw);
            if (!res.ok || !res.isOwner) {
              errEl.textContent = 'Reauthentication failed. Please check your password.';
              errEl.hidden = false;
              return;
            }
            _reauthVerifiedUntil = Date.now() + 5 * 60 * 1000;
            close();
            callback();
          };
        }
      }
    );
  }

  /* ---- Apply Published Website Content, Feature Flags & Maintenance ---- */
  function getFeature(key) {
    return (store.published.features || []).find((f) => f.key === key) || { key: key, status: 'Enabled', hidden: false };
  }

  function applyPublishedConfigToApp() {
    const c = store.published.content || DEFAULT_CONTENT;
    // Update public landing text safely (textContent only — zero innerHTML injection)
    const setTxt = (sel, val) => {
      const el = document.querySelector(sel);
      if (el && val !== undefined && val !== '') el.textContent = val;
    };
    setTxt('.hero-pill', c.hero_eyebrow);
    setTxt('.hero-tagline', c.hero_tagline);
    setTxt('#features .section-title', c.features_heading);
    setTxt('#features .section-subtitle', c.features_subtitle);
    setTxt('#about .section-title', c.about_heading);
    setTxt('#about .section-subtitle', c.about_subtitle);
    setTxt('#contact .section-title', c.contact_heading);
    setTxt('#contact p', c.contact_description);
    setTxt('.footer-bottom span:first-child', c.footer_copyright);

    const pBtn = document.getElementById('heroOpenWalletBtn');
    if (pBtn && c.hero_cta_primary) pBtn.textContent = c.hero_cta_primary;

    // Hide/show supported landing sections
    (store.published.sections || []).forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) el.hidden = s.visible === false;
    });

    // Apply feature flags to student sidebar nav
    (store.published.features || []).forEach((f) => {
      if (!f.nav || f.key === 'maintenance' || f.key === 'inheritance' || f.key === 'contributions' || f.key === 'badges' || f.key === 'leaderboards' || f.key === 'sgpa' || f.key === 'cgpa' || f.key === 'downloads' || f.key === 'registration') return;
      document.querySelectorAll('#sidebarNav .sidebar-item[data-nav="' + f.nav + '"]').forEach((btn) => {
        btn.hidden = Boolean(f.hidden) || (f.status === 'Owner Testing Only' && !hasOwnerAccess());
      });
    });

    // Discreet Owner Console button visibility (ONLY for verified owner or active local preview)
    const ownerVisible = hasOwnerAccess();
    const sBtn = document.getElementById('sidebarOwnerBtn');
    const dBtn = document.getElementById('dropdownOwnerBtn');
    if (sBtn) sBtn.hidden = !ownerVisible;
    if (dBtn) dBtn.hidden = !ownerVisible;

    // Maintenance Mode overlay (Owner Console remains accessible)
    const maintEl = document.getElementById('maintenanceOverlay');
    if (maintEl) {
      const active = Boolean(store.maintenance.active);
      const onOwnerHash = (window.location.hash || '').startsWith('#owner');
      if (active && !onOwnerHash && !hasOwnerAccess()) {
        maintEl.hidden = false;
        maintEl.innerHTML =
          '<div class="maintenance-card">' +
            '<span class="eyebrow">Scheduled Downtime</span>' +
            '<h2 style="font-family:var(--font-display);font-size:40px;font-weight:400;margin:10px 0;">' + window.SW.esc(store.maintenance.title || 'Maintenance Mode') + '</h2>' +
            '<p style="color:var(--champagne);line-height:1.6;margin-bottom:18px;">' + window.SW.esc(store.maintenance.message || c.maintenance_message) + '</p>' +
            (store.maintenance.expectedEnd ? '<p style="font-size:13.5px;color:#FFF0DC;">Expected return: <strong>' + window.SW.esc(store.maintenance.expectedEnd) + '</strong></p>' : '') +
            (store.maintenance.notice ? '<p style="font-size:13px;margin-top:12px;opacity:0.85;">' + window.SW.esc(store.maintenance.notice) + '</p>' : '') +
          '</div>';
      } else {
        maintEl.hidden = true;
      }
    }

    // Active homepage / dashboard pinned announcement banner
    const bannerEl = document.getElementById('publicAnnouncementStrip');
    if (bannerEl) {
      const now = new Date().toISOString();
      const activeAnn = (store.announcements || []).find((a) =>
        a.status === 'published' && a.showBanner &&
        (!a.expiresAt || a.expiresAt >= now.slice(0, 10))
      );
      if (activeAnn) {
        bannerEl.hidden = false;
        bannerEl.className = 'sw-announcement-strip ' + (activeAnn.priority === 'urgent' ? 'urgent' : '');
        bannerEl.innerHTML =
          '<strong>' + window.SW.esc(activeAnn.title) + ':</strong> ' +
          '<span>' + window.SW.esc(activeAnn.body) + '</span>' +
          (activeAnn.link && sanitizeUrl(activeAnn.link) ? '<a href="' + window.SW.esc(sanitizeUrl(activeAnn.link)) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;color:#FFF0DC;font-weight:600;">Learn more →</a>' : '');
      } else if (c.public_notice) {
        bannerEl.hidden = false;
        bannerEl.className = 'sw-announcement-strip';
        bannerEl.textContent = c.public_notice;
      } else {
        bannerEl.hidden = true;
      }
    }
  }

  /* ---- Export / Import Owner Configuration ONLY (Zero Private Student Data) ---- */
  function exportOwnerConfig() {
    const payload = {
      type: 'semester_wallet_owner_config',
      version: store.version,
      exportedAt: new Date().toISOString(),
      published: store.published,
      announcements: store.announcements,
      maintenance: store.maintenance,
      storageLimits: store.storageLimits,
      aiSettings: store.aiSettings
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'semester-wallet-owner-config-v' + store.version + '.json';
    a.click();
    URL.revokeObjectURL(url);
    store.backupMeta.lastBackupAt = new Date().toISOString();
    saveStore();
    logAudit('Exported Config Backup', 'Backups', '', 'v' + store.version, 'Success');
  }

  function importOwnerConfig(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (parsed.type !== 'semester_wallet_owner_config' || !parsed.published) {
            throw new Error('Invalid Owner configuration backup file.');
          }
          store.versions.unshift({
            id: window.SW.uid('ver'),
            version: store.version,
            ts: new Date().toISOString(),
            summary: 'Auto-backup before importing config file',
            changes: [],
            snapshot: JSON.parse(JSON.stringify(store.published))
          });
          store.published = Object.assign({}, store.published, parsed.published);
          if (Array.isArray(parsed.announcements)) store.announcements = parsed.announcements;
          if (parsed.maintenance) store.maintenance = Object.assign(store.maintenance, parsed.maintenance);
          store.version = (store.version || 1) + 1;
          _lastPublishedVersion = store.version;
          store.draft = null;
          saveStore();
          logAudit('Imported Config Backup', 'Backups', '', 'v' + store.version, 'Success');
          applyPublishedConfigToApp();
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsText(file);
    });
  }

  /* ---- Global Non-Destructive Browser Error Capture ---- */
  window.addEventListener('error', (e) => {
    if (e && e.message) recordHealthError(e.filename ? e.filename.split('/').pop() : 'Runtime', e.message);
  });
  window.addEventListener('unhandledrejection', (e) => {
    if (e && e.reason) recordHealthError('Promise', e.reason.message || String(e.reason));
  });

  window.SW_Owner = {
    store: store,
    saveStore: saveStore,
    sanitizeText: sanitizeText,
    sanitizeUrl: sanitizeUrl,
    DEFAULT_CONTENT: DEFAULT_CONTENT,
    verifyBackendOwner: verifyBackendOwner,
    hasOwnerAccess: hasOwnerAccess,
    isVerifiedBackend: isVerifiedBackend,
    resetOwnerState: resetOwnerState,
    enterOwnerViewMode: enterOwnerViewMode,
    enterOwnerEditMode: enterOwnerEditMode,
    exitOwnerEditMode: exitOwnerEditMode,
    bumpEditActivity: bumpEditActivity,
    getMode: getMode,
    ensureDraft: ensureDraft,
    saveDraftContent: saveDraftContent,
    saveDraftFeature: saveDraftFeature,
    undoDraft: undoDraft,
    redoDraft: redoDraft,
    computeDraftDiff: computeDraftDiff,
    discardDraft: discardDraft,
    publishDraft: publishDraft,
    restoreVersion: restoreVersion,
    moveToOwnerRecycle: moveToOwnerRecycle,
    requireReauth: requireReauth,
    getFeature: getFeature,
    applyPublishedConfigToApp: applyPublishedConfigToApp,
    exportOwnerConfig: exportOwnerConfig,
    importOwnerConfig: importOwnerConfig,
    logAudit: logAudit,
    getAuditLogs: getAuditLogs,
    getAnalytics: getAnalytics,
    recordAggregate: recordAggregate,
    getHealthErrors: getHealthErrors,
    clearHealthErrors: clearHealthErrors,
    pushOwnerNotif: pushOwnerNotif,
    setTestingMode: (v) => { _testingModeActive = Boolean(v); },
    isTestingMode: () => _testingModeActive
  };
})();
