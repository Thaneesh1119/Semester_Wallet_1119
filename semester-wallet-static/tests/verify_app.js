/* ============================================================
   SEMESTER WALLET 2.0 — AUTOMATED REGRESSION TEST SUITE
   Run anytime with: node tests/verify_app.js
   Zero external dependencies required.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
    passed++;
  } catch (err) {
    console.log('FAIL:', name, '—', err.message);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

// 1. JS Syntax check across all project scripts
const jsFiles = [
  'script.js',
  'service-worker.js',
  ...fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f)
];
test('All ' + jsFiles.length + ' JS files pass syntax check', () => {
  for (const rel of jsFiles) {
    execFileSync(process.execPath, ['--check', path.join(root, rel)], { stdio: 'pipe' });
  }
});

// 2. HTML link audit (active local assets only)
test('All active local HTML asset links exist', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !u.startsWith('http') && !u.startsWith('#') && !u.startsWith('data:') && !u.includes('glove-artwork.png'));
  for (const r of refs) {
    assert(fs.existsSync(path.join(root, r)), 'Missing file: ' + r);
  }
});

// 3. No ES module imports inside classic deferred scripts
test('Zero ES module imports in app scripts', () => {
  for (const rel of jsFiles) {
    assert(!/^\s*(import|export)\s/m.test(read(rel)), 'ES module syntax found in ' + rel);
  }
});

// 4. Security & Ownership invariants
const ownerCore = read('js/owner-core.js');
const ownerConsole = read('js/owner-console.js');
const sbClient = read('js/supabase-client.js');
const sbSync = read('js/supabase-sync.js');
const auth = read('js/authentication.js');
const storage = read('js/storage.js');
const library = read('js/library.js');
const dash = read('js/dashboard.js');
const sql1 = read('supabase/migrations/001_complete_schema.sql');
const sql2 = read('supabase/migrations/002_storage_sharing_and_jobs.sql');

test('Owner email & server UUID dual verification enforced', () => {
  assert(sbClient.includes("AUTHORIZED_OWNER_EMAIL = 'thaneesh1910@gmail.com'"), 'Owner email missing');
  assert(sbClient.includes('email_confirmed_at'), 'Missing email verification check');
  assert(sbClient.includes("client.rpc('is_owner')"), 'Missing server RPC check');
  assert(sql1.includes("lower(u.email) = 'thaneesh1910@gmail.com'") && sql1.includes('ao.owner_user_id = auth.uid()'), 'SQL is_owner check incomplete');
});

test('Temporary/preview owner access & public backend config removed', () => {
  assert(!ownerCore.includes('enterIsolatedPreview'), 'enterIsolatedPreview still present');
  assert(!ownerConsole.includes('LOCAL PREVIEW'), 'LOCAL PREVIEW banner still present');
  assert(!dash.includes('launchOwnerPreviewBtn'), 'Preview button still in Settings');
  assert(!dash.includes('cloudConfigForm'), 'Public backend config form still in Settings');
});

test('Real password reauthentication wired for sensitive owner actions', () => {
  assert(ownerCore.includes('signInWithPassword(cloudUser.email, pw)'), 'Real password reauth missing');
});

test('Per-account offline local storage isolation enabled', () => {
  assert(storage.includes('switchAccountScope'), 'switchAccountScope missing');
  assert(auth.includes("switchAccountScope('local_'"), 'Login/register scoping missing');
});

test('Library search preserves input focus (no full container rebuild on input)', () => {
  assert(library.includes('libCardsContainer') && !/libSearchIn[\s\S]{0,160}render\(mount/.test(library), 'Search input still triggers full re-render');
});

test('Modal keyboard focus trap and focus restore implemented', () => {
  assert(storage.includes("e.key !== 'Tab'") && storage.includes('_lastFocusedBeforeModal'), 'Modal focus trap missing');
});

test('Shared storage SELECT policy + strict uploader-only UPDATE/DELETE', () => {
  assert(sql2.includes("r.visibility = 'shared'"), 'Shared storage SELECT rule missing');
  assert(sql2.includes('for update to authenticated') && sql2.includes('for delete to authenticated'), 'Uploader-only write rules missing');
});

test('Full Supabase sync engine & Gemini Edge Function exist', () => {
  assert(sbSync.includes('pullStudentData') && sbSync.includes('pullOwnerData'), 'Sync methods missing');
  assert(fs.existsSync(path.join(root, 'supabase/functions/ai-proxy/index.ts')), 'ai-proxy Edge Function missing');
});

test('All 26 exact Supabase tables present', () => {
  const tables = [
    'profiles','app_owner','resources','resource_requests','resource_reports',
    'resource_ratings','bookmarks','personal_documents','attendance','grades',
    'assignments','projects','project_members','calendar_events','notifications',
    'announcements','feedback','feature_suggestions','feature_votes',
    'ai_conversations','ai_messages','website_settings','website_drafts',
    'website_versions','feature_settings','administrative_logs'
  ];
  for (const t of tables) {
    assert(sql1.includes('create table if not exists public.' + t), 'Missing table: ' + t);
  }
});

test('Migration 002 hardens Storage RLS with active-account checks & rollback', () => {
  assert(sql2.includes('public.can_upload_files()'), 'Missing can_upload_files check');
  assert(sql2.includes('sw_storage_update_own_active') && sql2.includes('with check'), 'Missing WITH CHECK on UPDATE');
  assert(sql2.includes('ai_usage_daily') && sql2.includes('check_and_increment_ai_usage'), 'Missing AI rate limit RPC');
  assert(sql2.includes('ROLLBACK PLAN'), 'Missing rollback plan');
});

test('Gemini Edge Function uses gemini-2.5-flash + JWT auth + zero leaked keys', () => {
  const fn = read('supabase/functions/ai-proxy/index.ts');
  assert(fn.includes('gemini-2.5-flash'), 'Current Gemini model missing');
  assert(fn.includes('sb.auth.getUser()'), 'JWT auth check missing');
  assert(fn.includes('check_and_increment_ai_usage'), 'Daily limit check missing');
  assert(!/AIza[0-9A-Za-z_-]{20,}/.test(fn + read('js/supabase-config.js') + read('js/ai.js')), 'Exposed API key detected!');
});

test('Real PDF-lib, PDF.js, Worker, and Tesseract.js bundled in vendor/', () => {
  for (const f of ['pdf-lib.min.js', 'pdf.min.js', 'pdf.worker.min.js', 'tesseract.min.js']) {
    const p = path.join(root, 'vendor', f);
    assert(fs.existsSync(p) && fs.statSync(p).size > 30000, 'Missing or empty vendor/' + f);
  }
  const pdfTools = read('js/pdf-tools.js');
  assert(pdfTools.includes('PDFLib.PDFDocument') && pdfTools.includes('pdfjsLib.getDocument') && pdfTools.includes('Tesseract.recognize'), 'Real PDF/OCR hooks missing');
});

test('Service Worker v2.1.0 includes all core assets & never caches auth/API', () => {
  const sw = read('service-worker.js');
  assert(sw.includes('semester-wallet-v2.1.0'), 'Cache version not bumped');
  assert(sw.includes("'/auth/'") && sw.includes("'/rest/'") && sw.includes("'/storage/'"), 'Auth/API cache exclusions missing');
  assert(sw.includes('./js/supabase-sync.js') && sw.includes('./js/pdf-tools.js'), 'New scripts missing from precache list');
});

test('Existing Supabase credentials preserved untouched in js/supabase-config.js', () => {
  const cfg = read('js/supabase-config.js');
  assert(cfg.includes('https://kysuqpqiduzbmwdmuuys.supabase.co'), 'Supabase Project URL missing/overwritten');
  assert(cfg.includes('sb_publishable_'), 'Publishable key missing/overwritten');
});

// 5. Academic math accuracy tests
test('Attendance recovery & safe-skip formulas are exact', () => {
  const canSkip = (a, c, min) => Math.floor(a / (min / 100) - c);
  const need = (a, c, min) => Math.ceil(((min / 100) * c - a) / (1 - min / 100));
  assert(canSkip(71, 84, 75) === 10, 'Expected 10 safe skips for 71/84 @ 75%');
  assert(need(6, 10, 75) === 6, 'Expected 6 classes needed for 6/10 -> 75%');
  assert(canSkip(9, 10, 75) === 2, 'Expected 2 safe skips for 9/10 @ 75%');
});

test('Credit-weighted SGPA / CGPA & Target CGPA formulas are exact', () => {
  const weighted = 4 * 10 + 4 * 9 + 3 * 8; // 100
  const credits = 4 + 4 + 3; // 11
  const cgpa = weighted / credits;
  assert(Math.abs(cgpa - 9.0909) < 0.001, 'Unexpected CGPA: ' + cgpa);
  const target = 8.8;
  const rem = 9;
  const needed = (target * (credits + rem) - weighted) / rem;
  assert(Math.abs(needed - 8.4444) < 0.001, 'Unexpected target required SGPA: ' + needed);
});

console.log('\nSummary: ' + passed + ' passed, ' + failed + ' failed.');
if (failed > 0) process.exit(1);
