/* ============================================================
   SEMESTER WALLET 2.0 — SIGNATURE WEB-SHOOTING ANIMATIONS
   Pulls incoming pages into the viewport with ivory silk strands.
   Supports skip button, reduced-motion, optional glove artwork,
   card grab pulse, download carry flyer, and cursor web thread.
   ============================================================ */

(function () {
  'use strict';

  let activeTimer = null;
  let finishCallback = null;
  let cursorCleanup = null;

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animationsAllowed() {
    return !(prefersReducedMotion() || (window.SW && !window.SW.prefs.animationsEnabled));
  }

  /* Optional custom glove artwork check (only swaps in if user drops PNG) */
  function probeOptionalGloveArtwork() {
    const heroImg = document.getElementById('heroGloveArtwork');
    const slot = document.getElementById('webGloveSlot');
    const probe = new Image();
    probe.onload = function () {
      if (heroImg) heroImg.hidden = false;
      if (slot) {
        slot.innerHTML = '<img src="assets/images/glove-artwork.png" alt="Web emitter" style="width:100%;height:auto;display:block;">';
      }
    };
    probe.onerror = function () {
      if (heroImg) heroImg.hidden = true;
    };
    probe.src = 'assets/images/glove-artwork.png';
  }

  function stopTransition() {
    const overlay = document.getElementById('webTransitionOverlay');
    if (activeTimer) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    if (overlay) {
      overlay.classList.remove('active', 'shoot');
      overlay.setAttribute('aria-hidden', 'true');
    }
    if (typeof finishCallback === 'function') {
      const cb = finishCallback;
      finishCallback = null;
      cb();
    }
  }

  function playWebTransition(onMidpoint) {
    if (!animationsAllowed()) {
      if (typeof onMidpoint === 'function') onMidpoint();
      return;
    }
    const overlay = document.getElementById('webTransitionOverlay');
    if (!overlay) {
      if (typeof onMidpoint === 'function') onMidpoint();
      return;
    }

    if (activeTimer) clearTimeout(activeTimer);
    finishCallback = null;
    overlay.classList.remove('shoot');
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');

    // Force reflow so SVG dash animation replays cleanly
    void overlay.offsetWidth;
    overlay.classList.add('shoot');

    // Swap view during peak tension (~320ms)
    setTimeout(() => {
      if (typeof onMidpoint === 'function') onMidpoint();
      const target = document.getElementById('dashboardContent') || document.getElementById('authView');
      if (target) {
        target.classList.remove('view-pull-in');
        void target.offsetWidth;
        target.classList.add('view-pull-in');
      }
    }, 310);

    // Complete & retract (780ms total within 600–900ms spec)
    activeTimer = setTimeout(() => {
      stopTransition();
    }, 780);
  }

  function grabElement(el) {
    if (!el || !animationsAllowed()) return;
    el.classList.remove('web-grabbed');
    void el.offsetWidth;
    el.classList.add('web-grabbed');
    setTimeout(() => el.classList.remove('web-grabbed'), 480);
  }

  function carryToDownload(fromEl, label) {
    if (!animationsAllowed()) return;
    const anchor = document.getElementById('topbarDownloadAnchor');
    if (!fromEl || !anchor) return;
    const start = fromEl.getBoundingClientRect();
    const end = anchor.getBoundingClientRect();

    const flyer = document.createElement('div');
    flyer.className = 'web-carry-flyer';
    flyer.textContent = label || 'Saved';
    flyer.style.left = (start.left + start.width / 2 - 30) + 'px';
    flyer.style.top = (start.top + start.height / 2 - 14) + 'px';
    document.body.appendChild(flyer);

    requestAnimationFrame(() => {
      const dx = end.left + end.width / 2 - (start.left + start.width / 2);
      const dy = end.top + end.height / 2 - (start.top + start.height / 2);
      flyer.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) scale(0.4)';
      flyer.style.opacity = '0.2';
    });

    setTimeout(() => flyer.remove(), 700);
  }

  /* Hero Interactive Wallet Tilt & Fan */
  function initHeroInteractions() {
    const scene = document.getElementById('heroWalletScene');
    const wallet = document.getElementById('heroLeatherWallet');
    if (!scene || !wallet) return;

    const toggleFan = () => scene.classList.toggle('wallet-open');
    wallet.addEventListener('click', toggleFan);
    wallet.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFan();
      }
    });

    if (window.matchMedia('(pointer: fine)').matches && animationsAllowed()) {
      scene.addEventListener('mousemove', (e) => {
        const rect = scene.getBoundingClientRect();
        const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 12;
        scene.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      });
      scene.addEventListener('mouseleave', () => {
        scene.style.transform = 'rotateX(0deg) rotateY(0deg)';
      });
    }
  }

  /* Optional Subtle Web-Thread Cursor Trail */
  function setCursorTrail(enabled) {
    const canvas = document.getElementById('webCursorCanvas');
    if (!canvas) return;
    if (cursorCleanup) {
      cursorCleanup();
      cursorCleanup = null;
    }
    if (!enabled || !animationsAllowed()) {
      canvas.hidden = true;
      return;
    }
    canvas.hidden = false;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const points = [];
    const onMove = (e) => {
      points.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (points.length > 16) points.shift();
    };
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove);

    let rafId = null;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        p1.life -= 0.045;
        if (p1.life > 0) {
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = 'rgba(232, 213, 183, ' + (p1.life * 0.48).toFixed(3) + ')';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      while (points.length && points[0].life <= 0) points.shift();
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    cursorCleanup = () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }

  function init() {
    const skipBtn = document.getElementById('webSkipBtn');
    if (skipBtn) skipBtn.addEventListener('click', stopTransition);
    probeOptionalGloveArtwork();
    initHeroInteractions();
    if (window.SW && window.SW.prefs.webCursorEnabled) {
      setCursorTrail(true);
    }
  }

  window.SW_Anim = {
    init: init,
    playWebTransition: playWebTransition,
    stopTransition: stopTransition,
    grabElement: grabElement,
    carryToDownload: carryToDownload,
    setCursorTrail: setCursorTrail
  };
})();
