/* ============================================================
   SEMESTER WALLET 2.0 — APPLICATION BOOTSTRAP (script.js)
   Coordinates startup, landing controls, FAQ accordion,
   offline/online banners, PWA installation (http/https only).
   ============================================================ */

(function () {
  'use strict';

  let deferredInstallPrompt = null;

  function initLandingControls() {
    // Mobile menu toggle
    const menuBtn = document.getElementById('mobileMenuToggle');
    const siteNav = document.getElementById('siteNav');
    if (menuBtn && siteNav) {
      menuBtn.addEventListener('click', () => siteNav.classList.toggle('open'));
    }

    // FAQ accordion
    document.querySelectorAll('.faq-question').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        if (item) item.classList.toggle('open');
      });
    });

    // Hero Open My Wallet signature transition
    const heroBtn = document.getElementById('heroOpenWalletBtn');
    if (heroBtn) {
      heroBtn.addEventListener('click', () => {
        if (window.SW_Auth && window.SW_Auth.hasActiveSession()) {
          window.SW_Nav.go('wallet', true);
        } else {
          window.SW_Nav.go('login', true);
        }
      });
    }

    // Logout buttons
    document.getElementById('sidebarLogoutBtn')?.addEventListener('click', () => window.SW_Auth.logout());
    document.getElementById('dropdownLogoutBtn')?.addEventListener('click', () => window.SW_Auth.logout());
  }

  function initNetworkStatus() {
    const banner = document.getElementById('networkBanner');
    if (!banner) return;
    const sync = () => { banner.hidden = navigator.onLine !== false; };
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
  }

  function initPWA() {
    // NEVER register service worker under file://
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (isHttp && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js').catch(() => {});
      });
    }

    const installBtn = document.getElementById('installAppBtn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.hidden = true;
      });
    }
  }

  function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // Closes active modal/editing popup WITHOUT publishing anything
        window.SW && window.SW.closeModal();
        const dd = document.getElementById('searchResultsDropdown');
        if (dd) dd.hidden = true;
        const pdd = document.getElementById('profileDropdown');
        if (pdd) pdd.hidden = true;
      }
    });

    // Warn owner before closing tab with unsaved draft changes
    window.addEventListener('beforeunload', (e) => {
      if (window.SW_Owner && window.SW_Owner.getMode() === 'OWNER_EDIT' && window.SW_Owner.computeDraftDiff().length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.SW_Nav && window.SW_Nav.init();
    window.SW_Anim && window.SW_Anim.init();
    window.SW_AI && window.SW_AI.init();
    window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
    initLandingControls();
    initNetworkStatus();
    initPWA();
    initKeyboardShortcuts();

    if (window.SW_Auth && window.SW_Auth.hasActiveSession()) {
      window.SW_Auth.renewSession();
    }

    // Initialize real Supabase backend, persistent session, Realtime sync & dual owner verification
    if (window.SW_Cloud) {
      await window.SW_Cloud.init();
    }
    window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();

    // Honor URL hash on load, or auto-open dashboard for returning persistent sessions
    const hash = (window.location.hash || '').replace(/^#/, '');
    if (hash && hash !== 'owner') {
      window.SW_Nav.applyRoute(hash);
    } else if (hash === 'owner' && window.SW_Owner && window.SW_Owner.hasOwnerAccess()) {
      // Strictly always open Owner Console in View Mode
      window.SW_Nav.applyRoute('owner');
    } else if (window.SW_Auth && window.SW_Auth.hasActiveSession() && window.SW.data.profile.onboarded) {
      // Always land on normal student dashboard after login/restart
      window.SW_Nav.go('dashboard', false);
    } else {
      window.SW_Nav.applyRoute('home');
    }

    document.body.classList.remove('app-booting');
  });
})();
