/* ============================================================
   SEMESTER WALLET 2.0 — HASH ROUTING, THEME & UNIVERSAL SEARCH
   All views live cleanly inside index.html (zero local fetch()).
   ============================================================ */

(function () {
  'use strict';

  const PAGE_TITLES = {
    dashboard: 'Dashboard',
    wallet: 'My Wallet',
    library: 'Academic Library',
    papers: 'Question Papers',
    lab: 'Lab Wallet',
    exam: 'Exam Mode',
    attendance: 'Attendance',
    calculator: 'SGPA and CGPA',
    assignments: 'Assignments',
    calendar: 'Calendar',
    projects: 'Projects & Teams',
    documents: 'Personal Documents',
    uploads: 'My Uploads',
    pdftools: 'PDF & Print Tools',
    requests: 'Resource Requests',
    community: 'Feedback & Roadmap',
    ai: 'Semester AI',
    notifications: 'Notifications',
    settings: 'Settings & Backup',
    owner: 'Owner Console'
  };

  let currentRoute = 'home';

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    if (window.SW) {
      window.SW.prefs.theme = next;
      window.SW.savePrefs();
    }
    const sun = document.getElementById('themeIconSun');
    const moon = document.getElementById('themeIconMoon');
    if (sun && moon) {
      sun.hidden = next === 'dark';
      moon.hidden = next !== 'dark';
    }
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }

  function closeMobileSidebar() {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebarBackdrop');
    if (sb) sb.classList.remove('mobile-open');
    if (bd) bd.classList.remove('open');
  }

  function updateBadges() {
    const data = window.SW.data;
    const pendingAssign = (data.assignments || []).filter((a) => a.status !== 'completed').length;
    const unreadNotifs = (data.notifications || []).filter((n) => !n.read).length;

    const ab = document.getElementById('sidebarAssignBadge');
    if (ab) { ab.textContent = pendingAssign; ab.hidden = pendingAssign === 0; }

    const nb = document.getElementById('sidebarNotifBadge');
    if (nb) { nb.textContent = unreadNotifs; nb.hidden = unreadNotifs === 0; }

    const dot = document.getElementById('topbarNotifDot');
    if (dot) { dot.textContent = unreadNotifs; dot.hidden = unreadNotifs === 0; }

    // Header user info
    const profile = data.profile || {};
    const name = profile.name || 'Student';
    const avatar = document.getElementById('topbarAvatar');
    if (avatar) {
      if (profile.avatarDataUrl) {
        avatar.innerHTML = '<img src="' + window.SW.esc(profile.avatarDataUrl) + '" alt="' + window.SW.esc(name) + '">';
      } else {
        avatar.textContent = name.charAt(0).toUpperCase();
      }
    }
    const dName = document.getElementById('dropdownUserName');
    const dMode = document.getElementById('dropdownUserMode');
    if (dName) dName.textContent = name;
    if (dMode) {
      dMode.textContent = profile.mode === 'cloud'
        ? 'Cloud Account'
        : (profile.mode === 'local-account' ? 'Local Registered Account' : 'Offline Personal Profile');
    }
  }

  function setActiveNav(route) {
    document.querySelectorAll('.sidebar-item[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === route);
    });
    document.querySelectorAll('.mobile-nav-btn[data-nav]').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      btn.classList.toggle('active', target === route && btn.id !== 'mobileUploadNavBtn');
    });
    const titleEl = document.getElementById('topbarPageTitle');
    if (titleEl) titleEl.textContent = PAGE_TITLES[route] || 'Dashboard';
  }

  function renderWorkspaceRoute(route) {
    const mount = document.getElementById('dashboardContent');
    if (!mount) return;
    setActiveNav(route);
    updateBadges();
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (window.SW_Owner) {
      window.SW_Owner.recordAggregate('page', route);
      window.SW_Owner.recordAggregate('feature', PAGE_TITLES[route] || route);
      // Enforce Feature Manager status gates (without deleting existing data)
      const fMap = { library: 'library', papers: 'papers', lab: 'lab', exam: 'exam', attendance: 'attendance', calculator: 'sgpa', pdftools: 'pdftools', documents: 'documents', projects: 'projects', requests: 'requests', calendar: 'calendar', ai: 'ai', community: 'feedback', uploads: 'uploads' };
      if (fMap[route]) {
        const feat = window.SW_Owner.getFeature(fMap[route]);
        if (feat && (feat.status === 'Disabled' || feat.status === 'Under Maintenance' || feat.status === 'Coming Soon' || (feat.status === 'Owner Testing Only' && !window.SW_Owner.hasOwnerAccess()))) {
          mount.innerHTML =
            '<div class="empty-state" style="max-width:560px;margin:48px auto;">' +
              '<h4>' + window.SW.esc(feat.name) + ' — ' + window.SW.esc(feat.status) + '</h4>' +
              '<p>' + window.SW.esc(feat.message || 'This feature is temporarily unavailable. Your existing data remains completely safe.') + '</p>' +
              '<button type="button" class="btn btn-primary btn-sm" data-nav="dashboard">Return to Dashboard</button>' +
            '</div>';
          return;
        }
      }
    }

    switch (route) {
      case 'dashboard':     window.SW_Dashboard && window.SW_Dashboard.render(mount); break;
      case 'wallet':        window.SW_Wallet && window.SW_Wallet.render(mount); break;
      case 'library':       window.SW_Library && window.SW_Library.render(mount, 'library'); break;
      case 'papers':        window.SW_Library && window.SW_Library.renderPapers(mount); break;
      case 'documents':     window.SW_Library && window.SW_Library.render(mount, 'personal'); break;
      case 'uploads':       window.SW_StudentExtras && window.SW_StudentExtras.renderMyUploads(mount); break;
      case 'community':     window.SW_StudentExtras && window.SW_StudentExtras.renderCommunity(mount); break;
      case 'requests':      window.SW_Library && window.SW_Library.renderRequests(mount); break;
      case 'attendance':    window.SW_Attendance && window.SW_Attendance.render(mount); break;
      case 'calculator':    window.SW_Calculator && window.SW_Calculator.render(mount); break;
      case 'assignments':   window.SW_Assignments && window.SW_Assignments.render(mount); break;
      case 'lab':           window.SW_Assignments && window.SW_Assignments.renderLabs(mount); break;
      case 'exam':          window.SW_Assignments && window.SW_Assignments.renderExams(mount); break;
      case 'projects':      window.SW_Assignments && window.SW_Assignments.renderProjects(mount); break;
      case 'pdftools':      (window.SW_PdfTools ? window.SW_PdfTools.render(mount) : (window.SW_Assignments && window.SW_Assignments.renderPdfTools(mount))); break;
      case 'calendar':      window.SW_Calendar && window.SW_Calendar.render(mount); break;
      case 'ai':            window.SW_AI && window.SW_AI.renderPage(mount); break;
      case 'notifications': window.SW_Dashboard && window.SW_Dashboard.renderNotifications(mount); break;
      case 'settings':      window.SW_Dashboard && window.SW_Dashboard.renderSettings(mount); break;
      default:              window.SW_Dashboard && window.SW_Dashboard.render(mount);
    }
  }

  function applyRoute(route) {
    const landing = document.getElementById('landingView');
    const auth = document.getElementById('authView');
    const dash = document.getElementById('dashboardView');
    const owner = document.getElementById('ownerView');
    closeMobileSidebar();

    if (route === 'owner') {
      if (!window.SW_Owner || !window.SW_Owner.hasOwnerAccess()) {
        window.SW.toast('Unauthorized: only the verified owner account can open the Owner Console.', 'danger');
        applyRoute('dashboard');
        return;
      }
      // Strictly always open Owner Console in VIEW MODE
      window.SW_Owner.enterOwnerViewMode();
      landing.hidden = true;
      auth.hidden = true;
      dash.hidden = true;
      if (owner) owner.hidden = false;
      window.SW_OwnerConsole && window.SW_OwnerConsole.render();
      window.SW_Owner.applyPublishedConfigToApp();
      return;
    }

    if (owner) owner.hidden = true;

    if (route === 'home' || route === 'features' || route === 'about' || route === 'contact') {
      landing.hidden = false;
      auth.hidden = true;
      dash.hidden = true;
      window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
      if (route !== 'home') {
        setTimeout(() => {
          const el = document.getElementById(route);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return;
    }

    if (route === 'login' || route === 'register' || route === 'forgot' || route === 'reset_password' || route === 'onboarding') {
      landing.hidden = true;
      auth.hidden = false;
      dash.hidden = true;
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (window.SW_Auth) window.SW_Auth.render(route);
      return;
    }

    // Dashboard routes require session or offline profile initialization
    if (window.SW_Auth && !window.SW_Auth.hasActiveSession()) {
      go('login', false);
      return;
    }

    landing.hidden = true;
    auth.hidden = true;
    dash.hidden = false;
    window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
    renderWorkspaceRoute(PAGE_TITLES[route] ? route : 'dashboard');
  }

  function go(route, useWebTransition) {
    const normalized = String(route || 'home').replace(/^#/, '') || 'home';
    currentRoute = normalized;
    if (window.location.hash !== '#' + normalized) {
      window.location.hash = '#' + normalized;
    }
    const exec = () => applyRoute(normalized);
    if (useWebTransition && window.SW_Anim) {
      window.SW_Anim.playWebTransition(exec);
    } else {
      exec();
    }
  }

  /* ---- Universal Search Engine ---- */
  function runUniversalSearch(query) {
    const q = String(query || '').trim().toLowerCase();
    const d = window.SW.data;
    const results = [];
    if (!q) return results;

    (d.subjects || []).forEach((s) => {
      if ((s.name + ' ' + s.code).toLowerCase().includes(q)) {
        results.push({ type: 'Subject', title: s.name, meta: 'Semester ' + s.semester + (s.code ? ' • ' + s.code : ''), nav: 'wallet' });
      }
    });
    (d.resources || []).forEach((r) => {
      if ((r.title + ' ' + (r.subject || '') + ' ' + (r.type || '')).toLowerCase().includes(q)) {
        results.push({ type: r.scope === 'personal' ? 'Document' : (r.scope === 'paper' ? 'Paper' : 'Resource'), title: r.title, meta: (r.subject || 'General') + ' • Sem ' + (r.semester || '-'), nav: r.scope === 'personal' ? 'documents' : (r.scope === 'paper' ? 'papers' : 'library') });
      }
    });
    (d.assignments || []).forEach((a) => {
      if ((a.title + ' ' + (a.subject || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Assignment', title: a.title, meta: (a.subject || '') + ' • Due ' + window.SW.formatDate(a.dueDate), nav: 'assignments' });
      }
    });
    (d.labs || []).forEach((l) => {
      if ((l.title + ' ' + (l.subject || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Lab', title: 'Exp ' + l.number + ': ' + l.title, meta: l.subject || '', nav: 'lab' });
      }
    });
    (d.projects || []).forEach((p) => {
      if ((p.title + ' ' + (p.course || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Project', title: p.title, meta: p.course || '', nav: 'projects' });
      }
    });
    (d.events || []).forEach((e) => {
      if ((e.title + ' ' + (e.category || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Event', title: e.title, meta: window.SW.formatDate(e.date), nav: 'calendar' });
      }
    });
    (d.timetable || []).forEach((t) => {
      if ((t.subject + ' ' + (t.day || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Timetable', title: t.subject, meta: t.day + ' ' + t.start, nav: 'calendar' });
      }
    });
    (d.flashcards || []).forEach((fc) => {
      if (((fc.question || '') + ' ' + (fc.answer || '') + ' ' + (fc.subject || '')).toLowerCase().includes(q)) {
        results.push({ type: 'Flashcard', title: fc.question, meta: fc.subject || 'Exam Mode', nav: 'exam' });
      }
    });
    Object.entries(PAGE_TITLES).forEach(([route, title]) => {
      if (route === 'owner' && !(window.SW_Owner && window.SW_Owner.hasOwnerAccess())) return;
      if ((title + ' ' + route).toLowerCase().includes(q)) {
        results.push({ type: 'Section', title: title, meta: 'Open module', nav: route });
      }
    });
    return results.slice(0, 14);
  }

  function initSearch() {
    const input = document.getElementById('universalSearchInput');
    const dd = document.getElementById('searchResultsDropdown');
    if (!input || !dd) return;

    const renderList = (items, heading) => {
      if (!items.length) {
        const q = input.value.trim();
        if (q && window.SW_Owner) window.SW_Owner.recordAggregate('zero_search', q);
        dd.innerHTML = '<div style="padding:12px;font-size:13px;color:var(--text-muted);">No matching records found.</div>';
        dd.hidden = false;
        return;
      }
      dd.innerHTML =
        '<div style="padding:4px 10px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-muted);">' + window.SW.esc(heading) + '</div>' +
        items.map((item) =>
          '<button type="button" class="search-result-row" data-search-nav="' + window.SW.esc(item.nav || 'dashboard') + '" data-search-term="' + window.SW.esc(item.title) + '">' +
            '<span class="badge">' + window.SW.esc(item.type) + '</span>' +
            '<span style="min-width:0;flex:1;"><strong style="display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + window.SW.esc(item.title) + '</strong><span style="font-size:12px;color:var(--text-muted);">' + window.SW.esc(item.meta || '') + '</span></span>' +
          '</button>'
        ).join('');
      dd.hidden = false;
      dd.querySelectorAll('.search-result-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const term = input.value.trim();
          if (term) {
            const recent = window.SW.safeGet(window.SW.config.recentSearchKey, []).filter((x) => x !== term);
            recent.unshift(term);
            window.SW.safeSet(window.SW.config.recentSearchKey, recent.slice(0, 6));
          }
          dd.hidden = true;
          go(btn.getAttribute('data-search-nav'), false);
        });
      });
    };

    input.addEventListener('input', () => {
      const val = input.value.trim();
      if (!val) {
        const recent = window.SW.safeGet(window.SW.config.recentSearchKey, []);
        if (recent.length) {
          renderList(recent.map((r) => ({ type: 'Recent', title: r, meta: 'Click to search again', nav: 'library' })), 'Recent Searches');
        } else {
          dd.hidden = true;
        }
        return;
      }
      renderList(runUniversalSearch(val), 'Matches');
    });

    input.addEventListener('focus', () => {
      if (!input.value.trim()) {
        const recent = window.SW.safeGet(window.SW.config.recentSearchKey, []);
        if (recent.length) {
          renderList(recent.map((r) => ({ type: 'Recent', title: r, meta: 'Saved search', nav: 'dashboard' })), 'Recent Searches');
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.topbar-search-wrap') && !e.target.closest('#mobileSearchBtn')) {
        dd.hidden = true;
        document.querySelector('.topbar-search-wrap')?.classList.remove('mobile-expanded');
      }
    });

    document.getElementById('mobileSearchBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrap = document.querySelector('.topbar-search-wrap');
      if (!wrap) return;
      wrap.classList.toggle('mobile-expanded');
      if (wrap.classList.contains('mobile-expanded')) input.focus();
    });
  }

  function init() {
    applyTheme(window.SW.prefs.theme || 'light');

    const dateEl = document.getElementById('topbarDate');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    }

    // Sidebar collapse
    const sidebar = document.getElementById('sidebar');
    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    if (sidebar && window.SW.prefs.sidebarCollapsed) {
      sidebar.classList.add('collapsed');
    }
    if (collapseBtn && sidebar) {
      collapseBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        window.SW.prefs.sidebarCollapsed = sidebar.classList.contains('collapsed');
        window.SW.savePrefs();
      });
    }

    // Mobile sidebar drawer
    const mobBtn = document.getElementById('mobileSidebarBtn');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (mobBtn && sidebar && backdrop) {
      mobBtn.addEventListener('click', () => {
        sidebar.classList.add('mobile-open');
        backdrop.classList.add('open');
      });
      backdrop.addEventListener('click', closeMobileSidebar);
    }

    // Theme toggle
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    // Profile dropdown
    const profileBtn = document.getElementById('profileMenuBtn');
    const profileDd = document.getElementById('profileDropdown');
    if (profileBtn && profileDd) {
      profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        profileDd.hidden = !profileDd.hidden;
      });
      document.addEventListener('click', () => { profileDd.hidden = true; });
    }

    // Mobile upload shortcut
    const mobUpload = document.getElementById('mobileUploadNavBtn');
    if (mobUpload) {
      mobUpload.addEventListener('click', () => {
        setTimeout(() => {
          const btn = document.getElementById('libraryUploadBtn');
          if (btn) btn.click();
        }, 120);
      });
    }

    // Global delegated navigation
    document.addEventListener('click', (e) => {
      const scrollEl = e.target.closest('[data-scroll]');
      if (scrollEl) {
        e.preventDefault();
        const targetId = scrollEl.getAttribute('data-scroll');
        document.getElementById('siteNav')?.classList.remove('open');
        if (document.getElementById('landingView').hidden) {
          go(targetId, false);
        } else {
          const section = document.getElementById(targetId);
          if (section) section.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }

      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        e.preventDefault();
        const dest = navEl.getAttribute('data-nav');
        const withWeb = navEl.getAttribute('data-web-transition') === 'true';
        go(dest, withWeb);
      }
    });

    // Hash change listener
    window.addEventListener('hashchange', () => {
      const route = (window.location.hash || '#home').replace(/^#/, '');
      if (route !== currentRoute) {
        currentRoute = route;
        applyRoute(route);
      }
    });

    initSearch();
    updateBadges();
  }

  window.SW_Nav = {
    init: init,
    go: go,
    applyRoute: applyRoute,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme,
    updateBadges: updateBadges,
    refreshCurrent: () => renderWorkspaceRoute(currentRoute)
  };
})();
