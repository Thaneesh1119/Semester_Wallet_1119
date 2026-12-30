/* ============================================================
   SEMESTER WALLET 2.0 — SERVICE WORKER (HTTPS / HTTP ONLY)
   Registered ONLY on http/https origins — NEVER under file://.
   Network-first for HTML/CSS/JS to prevent stale updates.
   NEVER caches authentication, Supabase API, or Gemini AI responses.
   ============================================================ */

const CACHE_NAME = 'semester-wallet-v2.1.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './css/animations.css',
  './css/wallet.css',
  './css/authentication.css',
  './css/dashboard.css',
  './css/responsive.css',
  './css/owner.css',
  './js/storage.js',
  './js/supabase-config.js',
  './js/supabase-client.js',
  './js/supabase-sync.js',
  './js/owner-core.js',
  './js/animations.js',
  './js/navigation.js',
  './js/authentication.js',
  './js/dashboard.js',
  './js/wallet.js',
  './js/attendance.js',
  './js/calculator.js',
  './js/library.js',
  './js/student-features.js',
  './js/assignments.js',
  './js/pdf-tools.js',
  './js/calendar.js',
  './js/ai.js',
  './js/owner-console.js',
  './vendor/pdf-lib.min.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './vendor/tesseract.min.js',
  './assets/icons/logo.svg',
  './assets/icons/icon-192.svg',
  './assets/icons/icon-512.svg',
  './assets/animations/web-pattern.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // NEVER cache cross-origin auth, Supabase API, Storage signed URLs, or Gemini calls
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/auth/') || url.pathname.includes('/rest/') || url.pathname.includes('/storage/')) return;

  // Network-first so CSS/JS updates arrive immediately when online
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});

// Support explicit client message to activate updated SW cleanly
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
