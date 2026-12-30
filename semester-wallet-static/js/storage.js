/* ============================================================
   SEMESTER WALLET 2.0 — STORAGE, CONFIG & CORE UTILITIES
   LocalStorage for preferences/state; IndexedDB for binary files.
   Handles file:// privacy restrictions gracefully.
   ============================================================ */

(function () {
  'use strict';

  /* ---- Central App Configuration (Safe to Edit) ---- */
  const SW_CONFIG = {
    appName: 'Semester Wallet',
    version: '2.0.0',
    storageKey: 'semester_wallet_v2_data',
    prefsKey: 'semester_wallet_v2_prefs',
    sessionKey: 'semester_wallet_v2_session',
    accountsKey: 'semester_wallet_v2_accounts',
    recentSearchKey: 'semester_wallet_v2_searches',
    dbName: 'SemesterWalletDB_v2',
    dbVersion: 1,
    maxFileBytes: 15 * 1024 * 1024, // 15 MB per local file safety limit
    defaultGradingScale: [
      { grade: 'O', points: 10 },
      { grade: 'A+', points: 9 },
      { grade: 'A', points: 8 },
      { grade: 'B+', points: 7 },
      { grade: 'B', points: 6 },
      { grade: 'C', points: 5 },
      { grade: 'P', points: 4 },
      { grade: 'F', points: 0 }
    ]
  };

  /* ---- Default Clean Empty Workspace (No Fabricated Statistics) ---- */
  function createEmptyData() {
    return {
      profile: {
        name: '',
        email: '',
        university: '',
        college: '',
        degree: '',
        branch: '',
        admissionYear: new Date().getFullYear(),
        currentSemester: 1,
        programLength: 8,
        regulation: '',
        rollNumber: '',
        avatarDataUrl: '',
        onboarded: false,
        mode: 'offline' // 'offline' | 'local-account' | 'cloud'
      },
      minAttendance: 75,
      gradingScale: SW_CONFIG.defaultGradingScale.slice(),
      subjects: [],        // { id, semester, code, name, credits, grade, gradePoint, isBacklog, conducted, attended, monthlyHistory: [] }
      resources: [],       // { id, scope: 'library'|'personal'|'paper', folder, title, type, university, college, regulation, branch, semester, subject, unit, year, fileName, mimeType, size, fileId, bookmarked, favorite, inherited, contributor, verified, ratingSum, ratingCount, reported, lastOpened, downloads, createdAt, textContent }
      requests: [],        // { id, title, subject, semester, description, upvotes, fulfilled, fulfilledBy, createdBy, createdAt }
      assignments: [],     // { id, title, subject, semester, dueDate, priority, status, notes, createdAt }
      labs: [],            // { id, number, subject, semester, title, aim, apparatus, theory, diagramDataUrl, observations, calculations, procedure, code, output, result, viva, status, updatedAt }
      exams: [],           // { id, subject, semester, date, hoursPerDay, completedUnits, remainingUnits, checklist: [] }
      flashcards: [],      // { id, subject, question, answer, mastered }
      questions: [],       // { id, subject, topic, type, prompt, options, answer, explanation, weak }
      projects: [],        // { id, title, course, deadline, progress, status, members: [{ name, role, task, score, notes, dispute }], evidence: [], createdAt }
      timetable: [],       // { id, day, start, end, subject, room }
      events: [],          // { id, title, category, date, time, notes, reminder }
      aiChats: [],         // { id, title, messages: [{ role, text, ts }], updatedAt }
      notifications: [],   // { id, title, message, read, type, ts }
      contributions: [],   // { id, resourceId, title, type, ts }
      downloadsCount: 0,
      recentlyOpened: [],  // [resourceId]
      cloudConfig: {
        supabaseUrl: '',
        supabaseAnonKey: '',
        aiEndpointUrl: '',
        googleClientId: ''
      },
      sessionsLog: []      // { id, label, createdAt, active }
    };
  }

  function createDefaultPrefs() {
    return {
      theme: 'light',
      animationsEnabled: true,
      webCursorEnabled: false,
      sidebarCollapsed: false,
      sharedDeviceMode: false,
      rememberSession: true,
      targetCgpa: 8.5,
      pomodoroMinutes: 25
    };
  }

  /* ---- Utilities ---- */
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  /* ---- Reusable Singular / Plural Formatting ---- */
  function plural(count, singular, pluralForm) {
    const n = Number(count) || 0;
    const word = n === 1 ? singular : (pluralForm || singular + 's');
    return n + ' ' + word;
  }

  /* ---- Dynamic Degree Semester Helpers (No Hardcoded 1..10) ---- */
  function getProgramLength() {
    const raw = Number(SW && SW.data && SW.data.profile && SW.data.profile.programLength);
    return Number.isInteger(raw) && raw >= 1 && raw <= 16 ? raw : 8;
  }

  function semesterOptionsHtml(selectedVal, includeAllOption) {
    const len = getProgramLength();
    const sel = String(selectedVal == null ? '' : selectedVal);
    let html = includeAllOption ? '<option value="">All Semesters</option>' : '';
    for (let i = 1; i <= len; i++) {
      html += '<option value="' + i + '" ' + (sel === String(i) ? 'selected' : '') + '>Semester ' + i + '</option>';
    }
    return html;
  }

  /* ---- Canvas Wrapped Empty/Hint Text Helper (Prevents Mobile Clipping) ---- */
  function drawWrappedCanvasText(ctx, text, cx, cy, maxWidth, lineHeight) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    const totalH = lines.length * lineHeight;
    let y = cy - totalH / 2 + lineHeight / 2;
    for (const l of lines) {
      ctx.fillText(l, cx, y);
      y += lineHeight;
    }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function daysUntil(dateStr) {
    if (!dateStr) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
    if (isNaN(target.getTime())) return null;
    return Math.round((target - now) / (1000 * 60 * 60 * 24));
  }

  /* ---- Salted SHA-256 (Web Crypto + Fallback for file://) ---- */
  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0') + '_' + str.length.toString(16);
  }

  async function hashPassword(password, salt) {
    const input = String(salt) + '::' + String(password);
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const buf = new TextEncoder().encode(input);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {
      /* Fallback below when subtle crypto is unavailable */
    }
    return 'fb_' + fallbackHash(input);
  }

  function randomSalt() {
    const arr = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---- Safe LocalStorage Wrapper ---- */
  function safeGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      toast('Storage limit reached or browser blocked local storage.', 'warn');
      return false;
    }
  }

  /* ---- IndexedDB File Vault ---- */
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB not supported in this browser.'));
        return;
      }
      try {
        const req = indexedDB.open(SW_CONFIG.dbName, SW_CONFIG.dbVersion);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('files')) {
            db.createObjectStore('files', { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => reject(req.error || new Error('Could not open IndexedDB.'));
      } catch (err) {
        reject(err);
      }
    });
    return dbPromise;
  }

  async function saveFileBlob(id, file) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put({
        id: id,
        blob: file,
        name: file.name || 'document',
        type: file.type || 'application/octet-stream',
        size: file.size || 0,
        savedAt: new Date().toISOString()
      });
      tx.oncomplete = () => resolve(id);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getFileBlob(id) {
    if (!id) return null;
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function deleteFileBlob(id) {
    if (!id) return;
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) { /* ignore */ }
  }

  async function getIndexedDBUsage() {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').getAll();
        req.onsuccess = () => {
          const rows = req.result || [];
          const bytes = rows.reduce((sum, r) => sum + (r.size || 0), 0);
          resolve({ count: rows.length, bytes: bytes });
        };
        req.onerror = () => resolve({ count: 0, bytes: 0 });
      });
    } catch (_) {
      return { count: 0, bytes: 0 };
    }
  }

  async function clearIndexedDB() {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) { /* ignore */ }
  }

  /* ---- Toast Notifications ---- */
  function toast(message, type) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'ok');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  /* ---- Reusable Modal Helper with Keyboard Focus Trap & Restore ---- */
  let _lastFocusedBeforeModal = null;

  function openModal(title, bodyHtml, options) {
    const opts = options || {};
    const root = document.getElementById('modalRoot');
    if (!root) return;
    _lastFocusedBeforeModal = document.activeElement;
    root.hidden = false;
    root.innerHTML =
      '<div class="modal-backdrop" id="activeModalBackdrop">' +
        '<div class="modal-card ' + (opts.large ? 'modal-lg' : '') + '" role="dialog" aria-modal="true" aria-labelledby="activeModalTitle">' +
          '<div class="modal-header">' +
            '<h3 id="activeModalTitle">' + esc(title) + '</h3>' +
            '<button type="button" class="icon-btn" id="activeModalClose" aria-label="Close modal">' +
              '<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="modal-body">' + bodyHtml + '</div>' +
        '</div>' +
      '</div>';

    const card = root.querySelector('.modal-card');
    const trapHandler = (e) => {
      if (e.key !== 'Tab' || !card) return;
      const focusables = card.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    };
    root.addEventListener('keydown', trapHandler);

    const close = () => {
      root.removeEventListener('keydown', trapHandler);
      root.hidden = true;
      root.innerHTML = '';
      if (_lastFocusedBeforeModal && typeof _lastFocusedBeforeModal.focus === 'function') {
        try { _lastFocusedBeforeModal.focus(); } catch (_) { /* ignore */ }
      }
      _lastFocusedBeforeModal = null;
      if (typeof opts.onClose === 'function') opts.onClose();
    };
    document.getElementById('activeModalClose').onclick = close;
    document.getElementById('activeModalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'activeModalBackdrop') close();
    });
    if (typeof opts.onMount === 'function') opts.onMount(root, close);
    setTimeout(() => {
      const firstInput = card && card.querySelector('input:not([type="hidden"]), textarea, select, button');
      if (firstInput) try { firstInput.focus(); } catch (_) { /* ignore */ }
    }, 10);
    return close;
  }

  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) {
      root.hidden = true;
      root.innerHTML = '';
      if (_lastFocusedBeforeModal && typeof _lastFocusedBeforeModal.focus === 'function') {
        try { _lastFocusedBeforeModal.focus(); } catch (_) { /* ignore */ }
      }
      _lastFocusedBeforeModal = null;
    }
  }

  function confirmDialog(title, message, onConfirm, confirmLabel) {
    openModal(title,
      '<p style="font-size:15px;color:var(--text-secondary);line-height:1.6;">' + esc(message) + '</p>' +
      '<div class="modal-footer">' +
        '<button type="button" class="btn btn-outline" id="confirmCancelBtn">Cancel</button>' +
        '<button type="button" class="btn btn-danger" id="confirmAcceptBtn">' + esc(confirmLabel || 'Confirm') + '</button>' +
      '</div>',
      {
        onMount: (root, close) => {
          root.querySelector('#confirmCancelBtn').onclick = close;
          root.querySelector('#confirmAcceptBtn').onclick = () => {
            close();
            if (typeof onConfirm === 'function') onConfirm();
          };
        }
      }
    );
  }

  /* ---- Per-Account Offline Storage Namespacing ---- */
  let _activeStorageKey = SW_CONFIG.storageKey;

  function computeScopedKey(accountId) {
    const clean = String(accountId || '').toLowerCase().replace(/[^a-z0-9@._-]/g, '');
    return clean ? SW_CONFIG.storageKey + '__' + clean : SW_CONFIG.storageKey;
  }

  /* ---- Global In-Memory State Synchronized to LocalStorage ---- */
  const SW = {
    config: SW_CONFIG,
    data: Object.assign(createEmptyData(), safeGet(_activeStorageKey, {})),
    prefs: Object.assign(createDefaultPrefs(), safeGet(SW_CONFIG.prefsKey, {})),

    /* Switches isolated local storage namespace per account (prevents offline cross-account leak) */
    switchAccountScope: function (accountId) {
      const nextKey = computeScopedKey(accountId);
      if (nextKey === _activeStorageKey) return;
      _activeStorageKey = nextKey;
      const scoped = safeGet(nextKey, null);
      if (scoped && typeof scoped === 'object') {
        SW.data = Object.assign(createEmptyData(), scoped);
      } else {
        SW.data = createEmptyData();
      }
      if (window.SW_Nav && typeof window.SW_Nav.updateBadges === 'function') {
        window.SW_Nav.updateBadges();
      }
    },

    getActiveStorageKey: function () {
      return _activeStorageKey;
    },

    save: function (skipCloudPush) {
      safeSet(_activeStorageKey, SW.data);
      if (!skipCloudPush && window.SW_Sync && typeof window.SW_Sync.schedulePush === 'function') {
        window.SW_Sync.schedulePush();
      }
      if (window.SW_Nav && typeof window.SW_Nav.updateBadges === 'function') {
        window.SW_Nav.updateBadges();
      }
    },

    savePrefs: function () {
      safeSet(SW_CONFIG.prefsKey, SW.prefs);
    },

    notifyBrowser: function (title, body) {
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body: body || '' });
        }
      } catch (_) { /* ignore */ }
    },

    addNotification: function (title, message, type) {
      SW.data.notifications.unshift({
        id: uid('notif'),
        title: title,
        message: message,
        type: type || 'info',
        read: false,
        ts: new Date().toISOString()
      });
      if (SW.data.notifications.length > 60) {
        SW.data.notifications = SW.data.notifications.slice(0, 60);
      }
      SW.notifyBrowser(title, message);
      SW.save();
    },

    getStorageStats: async function () {
      const lsBytes = (localStorage.getItem(_activeStorageKey) || '').length * 2;
      const idb = await getIndexedDBUsage();
      return {
        localStorageBytes: lsBytes,
        indexedDBBytes: idb.bytes,
        filesCount: idb.count,
        totalBytes: lsBytes + idb.bytes
      };
    },

    exportBackup: function () {
      const payload = {
        app: 'Semester Wallet',
        version: SW_CONFIG.version,
        exportedAt: new Date().toISOString(),
        data: SW.data,
        prefs: SW.prefs
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'semester-wallet-backup-' + todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Full workspace JSON backup exported.', 'ok');
    },

    importBackup: function (file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            const incoming = parsed.data || parsed;
            if (!incoming || typeof incoming !== 'object' || !incoming.profile) {
              throw new Error('Invalid backup file format.');
            }
            SW.data = Object.assign(createEmptyData(), incoming);
            if (parsed.prefs) {
              SW.prefs = Object.assign(createDefaultPrefs(), parsed.prefs);
              SW.savePrefs();
            }
            SW.save();
            resolve();
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(new Error('Could not read backup file.'));
        reader.readAsText(file);
      });
    },

    resetAll: async function () {
      SW.data = createEmptyData();
      SW.save();
      await clearIndexedDB();
      toast('All local academic records and files were cleared.', 'warn');
    },

    /* Exposed helpers */
    uid: uid,
    plural: plural,
    getProgramLength: getProgramLength,
    semesterOptionsHtml: semesterOptionsHtml,
    drawWrappedCanvasText: drawWrappedCanvasText,
    esc: esc,
    formatBytes: formatBytes,
    formatDate: formatDate,
    todayISO: todayISO,
    daysUntil: daysUntil,
    hashPassword: hashPassword,
    randomSalt: randomSalt,
    safeGet: safeGet,
    safeSet: safeSet,
    saveFileBlob: saveFileBlob,
    getFileBlob: getFileBlob,
    deleteFileBlob: deleteFileBlob,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirmDialog: confirmDialog
  };

  window.SW = SW;
})();
