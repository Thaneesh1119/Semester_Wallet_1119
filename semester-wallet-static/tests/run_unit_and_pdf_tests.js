/* ============================================================
   SEMESTER WALLET — DEEP UNIT & REAL PDF-LIB BINARY TESTS
   Run with: node tests/run_unit_and_pdf_tests.js
   Tests the ACTUAL shipped JS functions (zero mocks of math).
   ============================================================ */

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.resolve(__dirname, '..');
const loadScript = (rel, ctx) => vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), ctx, { filename: rel });

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    const r = fn();
    if (r && typeof r.then === 'function') return r.then(() => { console.log('PASS:', name); passed++; }).catch((e) => { console.log('FAIL:', name, '—', e.message); failed++; });
    console.log('PASS:', name);
    passed++;
  } catch (e) {
    console.log('FAIL:', name, '—', e.message);
    failed++;
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

async function main() {
  // Minimal browser sandbox to load actual calculator.js, attendance.js, storage.js
  const storageMap = new Map();
  const sandbox = {
    window: null,
    document: { getElementById: () => null, querySelector: () => null, addEventListener: () => {} },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    console, Math, Number, String, Array, Object, Date, JSON, Set, Map, RegExp, parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout,
    URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    crypto: require('crypto').webcrypto
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);

  loadScript('js/storage.js', ctx);
  loadScript('js/calculator.js', ctx);
  loadScript('js/attendance.js', ctx);

  const SW = ctx.window.SW;
  const Calc = ctx.window.SW_Calculator;
  const Att = ctx.window.SW_Attendance;

  // --- 1. Grammar singular/plural ---
  test('SW.plural handles 0, 1, and >1 correctly', () => {
    assert(SW.plural(1, 'credit') === '1 credit', '1 credit');
    assert(SW.plural(2, 'credit') === '2 credits', '2 credits');
    assert(SW.plural(0, 'credit') === '0 credits', '0 credits');
    assert(SW.plural(1, 'item') === '1 item', '1 item');
    assert(SW.plural(1, 'subject') === '1 subject', '1 subject');
    assert(SW.plural(1, 'file') === '1 file', '1 file');
    assert(SW.plural(1, 'assignment') === '1 assignment', '1 assignment');
    assert(SW.plural(1, 'class', 'classes') === '1 class', '1 class');
    assert(SW.plural(3, 'class', 'classes') === '3 classes', '3 classes');
  });

  // --- 2. SGPA/CGPA Calculator Validation Regression Tests ---
  const sampleStats = Calc.computeBySemester([
    { semester: 1, credits: 4, grade: 'O', gradePoint: 10 },
    { semester: 1, credits: 4, grade: 'A+', gradePoint: 9 },
    { semester: 2, credits: 3, grade: 'A', gradePoint: 8 },
    { semester: 2, credits: 2, grade: 'F', gradePoint: 0, isBacklog: true },
    { semester: 3, credits: 3, grade: '', gradePoint: '' } // ungraded ignored
  ]);

  test('CGPA excludes ungraded subjects, includes failed subject (0 pts) and backlogs', () => {
    // Weighted = 40+36+24+0 = 100; Credits = 4+4+3+2 = 13
    assert(sampleStats.totalCredits === 13, 'Expected 13 credits, got ' + sampleStats.totalCredits);
    assert(sampleStats.totalWeighted === 100, 'Expected 100 weighted, got ' + sampleStats.totalWeighted);
    assert(Math.abs(sampleStats.cgpa - 100 / 13) < 1e-6, 'CGPA mismatch');
    assert(sampleStats.backlogs.length === 1, 'Expected 1 backlog');
  });

  test('Target CGPA rejects negative, zero, blank, NaN, and > maxScale (no silent 8.5)', () => {
    for (const bad of ['-2', '-0.1', '0', '', '   ', 'abc', 'Infinity', '10.5', '15']) {
      const r = Calc.calculateTargetPlan(bad, '24', sampleStats, 10);
      assert(r.valid === false, 'Should reject target=' + JSON.stringify(bad) + ', got ' + JSON.stringify(r));
    }
  });

  test('Remaining credits rejects negative, zero, blank, and NaN (no silent 24 or 1)', () => {
    for (const bad of ['-5', '-1', '0', '', '   ', 'xyz', 'NaN']) {
      const r = Calc.calculateTargetPlan('8.5', bad, sampleStats, 10);
      assert(r.valid === false, 'Should reject rem=' + JSON.stringify(bad) + ', got ' + JSON.stringify(r));
    }
  });

  test('Impossible target, achieved target, and normal target return exact math', () => {
    const imp = Calc.calculateTargetPlan('9.5', '10', sampleStats, 10);
    assert(imp.valid && imp.kind === 'impossible', 'Expected impossible for 9.5 with 10 credits');
    const ach = Calc.calculateTargetPlan('2', '10', sampleStats, 10);
    assert(ach.valid && ach.kind === 'achieved', 'Expected achieved for target 2.0');
    const ok = Calc.calculateTargetPlan('8.5', '13', sampleStats, 10);
    // Needed = (8.5*26 - 100) / 13 = 121 / 13 = 9.30769...
    assert(ok.valid && ok.kind === 'ok' && Math.abs(ok.required - 121 / 13) < 1e-6, 'Normal target mismatch: ' + JSON.stringify(ok));
  });

  test('Empty academic records handled cleanly without division by zero', () => {
    const empty = Calc.computeBySemester([]);
    assert(empty.cgpa === null && empty.totalCredits === 0, 'Empty CGPA should be null');
    const plan = Calc.calculateTargetPlan('8.0', '20', empty, 10);
    assert(plan.valid && Math.abs(plan.required - 8.0) < 1e-6, 'Empty record needs exact target SGPA');
  });

  // --- 3. Attendance Math across 65%, 75%, 80%, 85%, 90%, 100% ---
  test('Attendance exact across 65, 75, 80, 85, 90, 100 targets + invalid guards', () => {
    assert(Att.calcProjection(71, 84, 75).canSkip === 10, '71/84 @75%');
    assert(Att.calcProjection(6, 10, 75).need === 6, '6/10 -> 75%');
    assert(Att.calcProjection(6, 10, 65).need === 2, '6/10 -> 65% needs 2 (8/12=66.7%)');
    assert(Att.calcProjection(6, 10, 80).need === 10, '6/10 -> 80% needs 10 (16/20=80%)');
    assert(Att.calcProjection(6, 10, 85).need === 17, '6/10 -> 85% needs 17 (23/27=85.2%)');
    assert(Att.calcProjection(6, 10, 90).need === 30, '6/10 -> 90% needs 30 (36/40=90%)');
    assert(Att.calcProjection(9, 10, 100).status === 'impossible', '9/10 @100% must be impossible');
    assert(Att.calcProjection(10, 10, 100).status === 'ok' && Att.calcProjection(10, 10, 100).canSkip === 0, '10/10 @100% safe with 0 skips');
    assert(Att.calcProjection(11, 10, 75).status === 'invalid', 'attended > conducted rejected');
    assert(Att.calcProjection(-1, 10, 75).status === 'invalid', 'negative rejected');
    assert(Att.calcProjection(2.5, 10, 75).status === 'invalid', 'decimal rejected');
    assert(Att.calcProjection(0, 0, 75).status === 'empty', '0/0 empty');
  });

  // --- 4. Real PDF-lib Binary Processing Test (Merge, Split, Delete, Rotate, Compress) ---
  await test('Real vendor/pdf-lib.min.js executes Merge, Split, Delete, Rotate & Compress', async () => {
    const pdfLibCode = fs.readFileSync(path.join(root, 'vendor/pdf-lib.min.js'), 'utf8');
    const pdfCtx = vm.createContext({ window: {}, self: {}, console, Uint8Array, ArrayBuffer, DataView, Math, Date, Object, Array, String, Number, Error, RegExp, Map, Set, Promise, setTimeout, clearTimeout, TextEncoder, TextDecoder });
    pdfCtx.self = pdfCtx;
    pdfCtx.window = pdfCtx;
    vm.runInContext(pdfLibCode, pdfCtx);
    const { PDFDocument, degrees } = pdfCtx.PDFLib;

    const d1 = await PDFDocument.create();
    d1.addPage([400, 500]);
    d1.addPage([400, 500]);
    const b1 = await d1.save();

    const d2 = await PDFDocument.create();
    d2.addPage([400, 500]);
    const b2 = await d2.save();

    // Merge -> 3 pages
    const merged = await PDFDocument.create();
    for (const bytes of [b1, b2]) {
      const src = await PDFDocument.load(bytes);
      (await merged.copyPages(src, src.getPageIndices())).forEach((p) => merged.addPage(p));
    }
    const mergedBytes = await merged.save({ useObjectStreams: true });
    assert(Buffer.from(mergedBytes.slice(0, 5)).toString() === '%PDF-', 'Merged output invalid PDF header');
    const reloaded = await PDFDocument.load(mergedBytes);
    assert(reloaded.getPageCount() === 3, 'Expected 3 merged pages');

    // Split/Extract pages [2, 0] (rearrange) -> 2 pages
    const split = await PDFDocument.create();
    (await split.copyPages(reloaded, [2, 0])).forEach((p) => split.addPage(p));
    assert(split.getPageCount() === 2, 'Expected 2 split pages');

    // Rotate 90 degrees
    reloaded.getPage(0).setRotation(degrees(90));
    const rotBytes = await reloaded.save();
    const rotCheck = await PDFDocument.load(rotBytes);
    assert(rotCheck.getPage(0).getRotation().angle === 90, 'Rotation not persisted');

    // Delete page 1 -> 2 pages
    const del = await PDFDocument.create();
    (await del.copyPages(reloaded, [0, 2])).forEach((p) => del.addPage(p));
    assert(del.getPageCount() === 2, 'Delete page failed');
  });

  // --- 5. Verify no unwanted dashboard Failed/syncStatusPill badge ---
  test('No #syncStatusPill dashboard badge reintroduced', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const sync = fs.readFileSync(path.join(root, 'js/supabase-sync.js'), 'utf8');
    assert(!html.includes('syncStatusPill') && !sync.includes('syncStatusPill'), 'syncStatusPill found!');
  });

  console.log('\nDeep Unit & PDF Tests Summary: ' + passed + ' passed, ' + failed + ' failed.');
  if (failed > 0) process.exit(1);
}

main();
