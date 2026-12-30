/* ============================================================
   SEMESTER WALLET 2.0 — REAL PDF, OCR & A4 LAB PRINT STUDIO
   Powered by local vendor libraries:
     • vendor/pdf-lib.min.js      (Merge, Split, Delete, Reorder, Rotate, Compress, Img→PDF)
     • vendor/pdf.min.js          (PDF→Image, Text Extraction, Preview)
     • vendor/tesseract.min.js    (English OCR Scanning)
   Every button performs real client-side document processing.
   ============================================================ */

(function () {
  'use strict';

  let activeTab = 'studio';
  let labItems = [];       // { type: 'img'|'table', src, label, size: 'small'|'medium'|'large', experiment: 1 }
  let labMargin = 16;
  let labCols = 2;
  let ocrResult = '';
  let ocrProgress = '';
  let extractedText = '';

  function ensurePdfWorker() {
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    }
  }

  function downloadBytes(bytes, filename, mime) {
    const blob = new Blob([bytes], { type: mime || 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.SW.toast('Downloaded ' + filename + ' (' + window.SW.formatBytes(blob.size) + ')', 'ok');
  }

  function parsePageSpec(spec, maxPages) {
    const out = [];
    String(spec || '').split(',').forEach((part) => {
      const p = part.trim();
      if (!p) return;
      if (p.includes('-')) {
        const [a, b] = p.split('-').map((n) => parseInt(n.trim(), 10));
        if (!isNaN(a) && !isNaN(b)) {
          const step = a <= b ? 1 : -1;
          for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
            if (i >= 1 && i <= maxPages) out.push(i - 1);
          }
        }
      } else {
        const n = parseInt(p, 10);
        if (!isNaN(n) && n >= 1 && n <= maxPages) out.push(n - 1);
      }
    });
    return out;
  }

  function render(mount) {
    ensurePdfWorker();
    const hasPdfLib = typeof window.PDFLib !== 'undefined';
    const hasPdfJs = typeof window.pdfjsLib !== 'undefined';
    const hasOcr = typeof window.Tesseract !== 'undefined';
    const esc = window.SW.esc;

    const tabs = [
      ['studio', 'A4 Lab Print Studio'],
      ['merge', 'Merge PDFs'],
      ['organize', 'Split / Delete / Rotate / Order'],
      ['img2pdf', 'Images → PDF'],
      ['pdf2img', 'PDF → Images & Text'],
      ['ocr', 'OCR Scanner']
    ];

    let body = '';
    if (activeTab === 'studio') {
      const sizeHeights = { small: '110px', medium: '175px', large: '250px' };
      const expGroups = {};
      labItems.forEach((it, idx) => {
        const k = 'Experiment ' + (it.experiment || 1);
        if (!expGroups[k]) expGroups[k] = [];
        expGroups[k].push({ it, idx });
      });

      body =
        '<div class="grid-asymmetric">' +
          '<div class="card no-print">' +
            '<div class="card-head"><h3>Lab Printing Controls</h3></div>' +
            '<div style="display:flex;flex-direction:column;gap:12px;">' +
              '<div class="field"><label>Add Circuit / Block Diagrams (preserves aspect ratio &amp; text)</label><input id="lpFiles" type="file" accept="image/*" multiple class="input"></div>' +
              '<div class="form-grid">' +
                '<div class="field"><label>Experiment #</label><input id="lpExpNum" type="number" min="1" value="1" class="input"></div>' +
                '<div class="field"><label>Default Size</label><select id="lpSize" class="select"><option value="small">Small</option><option value="medium" selected>Medium</option><option value="large">Large</option></select></div>' +
                '<div class="field"><label>Items Per Row</label><select id="lpCols" class="select"><option value="1" ' + (labCols === 1 ? 'selected' : '') + '>1 (Full Width)</option><option value="2" ' + (labCols === 2 ? 'selected' : '') + '>2 (3–4 Tables / Page)</option></select></div>' +
                '<div class="field"><label>Margin (px)</label><input id="lpMargin" type="number" min="6" max="48" value="' + labMargin + '" class="input"></div>' +
              '</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-outline btn-sm" id="lpAddTbl">+ Add Obs Table</button>' +
                '<button type="button" class="btn btn-primary btn-sm" id="lpPrintBtn">Print / Save A4 PDF</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="lpClearBtn">Clear</button>' +
              '</div>' +
              '<p class="field-hint">Different experiments stay separated into clean groups. Choose "Save as PDF" + Paper "A4" for crisp vector output.</p>' +
            '</div>' +
          '</div>' +
          '<div class="card"><div class="card-head no-print"><h3>A4 Live Preview</h3><span class="badge">' + window.SW.plural(labItems.length, 'item') + '</span></div>' +
            (Object.keys(expGroups).length
              ? Object.entries(expGroups).map(([expTitle, rows]) =>
                  '<div class="print-sheet" style="display:block;margin-bottom:14px;padding:' + labMargin + 'px;">' +
                    '<div style="font-weight:700;font-size:12px;border-bottom:1px solid #790B13;padding-bottom:4px;margin-bottom:10px;color:#45060D;">' + esc(expTitle) + '</div>' +
                    '<div style="display:grid;grid-template-columns:repeat(' + labCols + ',1fr);gap:10px;">' +
                      rows.map(({ it, idx }) =>
                        '<div class="print-sheet-cell" style="min-height:' + (sizeHeights[it.size] || '160px') + ';">' +
                          (it.type === 'img'
                            ? '<img src="' + it.src + '" alt="' + esc(it.label) + '" style="max-height:' + (sizeHeights[it.size] || '160px') + ';width:auto;object-fit:contain;">'
                            : '<strong style="margin-bottom:4px;">' + esc(it.label) + '</strong><table style="width:100%;border-collapse:collapse;font-size:10px;" border="1"><tr><th>S.No</th><th>Input</th><th>Reading</th><th>Output</th></tr><tr><td>1</td><td>&nbsp;</td><td></td><td></td></tr><tr><td>2</td><td>&nbsp;</td><td></td><td></td></tr><tr><td>3</td><td>&nbsp;</td><td></td><td></td></tr></table>') +
                          '<div class="no-print" style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;justify-content:center;">' +
                            '<select data-lp-sz="' + idx + '" class="select" style="width:auto;padding:2px 6px;font-size:10.5px;">' + ['small','medium','large'].map((s) => '<option value="' + s + '" ' + (it.size === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select>' +
                            '<button type="button" class="btn btn-ghost btn-sm" style="font-size:10px;padding:2px 6px;" data-lp-rm="' + idx + '">Remove</button>' +
                          '</div>' +
                        '</div>'
                      ).join('') +
                    '</div>' +
                  '</div>'
                ).join('')
              : '<div class="print-sheet" style="display:flex;align-items:center;justify-content:center;color:#845458;font-size:13px;">Add diagrams or observation tables to preview your A4 lab sheet.</div>') +
          '</div>' +
        '</div>';
    } else if (activeTab === 'merge') {
      body =
        '<div class="card" style="max-width:680px;">' +
          '<div class="card-head"><h3>Merge Multiple PDFs</h3><span class="badge ' + (hasPdfLib ? 'badge-ok' : 'badge-danger') + '">' + (hasPdfLib ? 'PDF-lib Ready' : 'Missing vendor/pdf-lib.min.js') + '</span></div>' +
          '<div class="field" style="margin-bottom:14px;"><label>Select 2 or more PDF files</label><input id="pmFiles" type="file" accept="application/pdf" multiple class="input"></div>' +
          '<button type="button" class="btn btn-primary" id="pmRunBtn" ' + (hasPdfLib ? '' : 'disabled') + '>Merge &amp; Download PDF</button>' +
        '</div>';
    } else if (activeTab === 'organize') {
      body =
        '<div class="card" style="max-width:720px;">' +
          '<div class="card-head"><h3>Split, Delete, Rearrange, Rotate &amp; Compress</h3><span class="badge ' + (hasPdfLib ? 'badge-ok' : 'badge-danger') + '">' + (hasPdfLib ? 'PDF-lib Ready' : 'Missing PDF-lib') + '</span></div>' +
          '<div class="form-grid">' +
            '<div class="field col-span-full"><label>Choose PDF File</label><input id="poFile" type="file" accept="application/pdf" class="input"></div>' +
            '<div class="field"><label>Pages / Order (e.g., 1-3,5 or 3,1,2)</label><input id="poSpec" class="input" placeholder="Leave blank for all pages"></div>' +
            '<div class="field"><label>Rotation (degrees)</label><select id="poRot" class="select"><option value="0">0° (No Rotation)</option><option value="90">90° Clockwise</option><option value="180">180°</option><option value="270">270°</option></select></div>' +
            '<div class="field col-span-full"><label>Action</label><select id="poAction" class="select"><option value="extract">Extract / Rearrange Selected Pages (Split)</option><option value="delete">Delete Selected Pages</option><option value="rotate">Rotate Pages</option><option value="compress">Rebuild &amp; Optimize (Compress Object Streams)</option></select></div>' +
            '<div class="col-span-full"><button type="button" class="btn btn-primary" id="poRunBtn" ' + (hasPdfLib ? '' : 'disabled') + '>Process &amp; Download PDF</button></div>' +
          '</div>' +
        '</div>';
    } else if (activeTab === 'img2pdf') {
      body =
        '<div class="card" style="max-width:680px;">' +
          '<div class="card-head"><h3>Convert Images to A4 PDF</h3><span class="badge ' + (hasPdfLib ? 'badge-ok' : 'badge-danger') + '">' + (hasPdfLib ? 'PDF-lib Ready' : 'Missing PDF-lib') + '</span></div>' +
          '<div class="field" style="margin-bottom:14px;"><label>Choose JPG or PNG images (one per A4 page, aspect preserved)</label><input id="i2pFiles" type="file" accept="image/jpeg,image/png" multiple class="input"></div>' +
          '<button type="button" class="btn btn-primary" id="i2pRunBtn" ' + (hasPdfLib ? '' : 'disabled') + '>Build &amp; Download A4 PDF</button>' +
        '</div>';
    } else if (activeTab === 'pdf2img') {
      body =
        '<div class="card" style="max-width:820px;">' +
          '<div class="card-head"><h3>PDF → Images &amp; Text Extraction</h3><span class="badge ' + (hasPdfJs ? 'badge-ok' : 'badge-danger') + '">' + (hasPdfJs ? 'PDF.js Ready' : 'Missing vendor/pdf.min.js') + '</span></div>' +
          '<div class="field" style="margin-bottom:12px;"><label>Choose PDF File</label><input id="p2iFile" type="file" accept="application/pdf" class="input"></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="p2iExtractBtn" ' + (hasPdfJs ? '' : 'disabled') + '>Extract Embedded Text</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="p2iRenderBtn" ' + (hasPdfJs ? '' : 'disabled') + '>Render Pages to PNG</button>' +
          '</div>' +
          (extractedText ? '<textarea class="textarea" rows="10" readonly>' + esc(extractedText) + '</textarea>' : '') +
          '<div id="p2iGallery" class="grid-2" style="margin-top:14px;"></div>' +
        '</div>';
    } else {
      body =
        '<div class="card" style="max-width:820px;">' +
          '<div class="card-head"><h3>English OCR Scanner (Notes / Scanned Diagrams)</h3><span class="badge ' + (hasOcr ? 'badge-ok' : 'badge-danger') + '">' + (hasOcr ? 'Tesseract.js Ready' : 'Missing vendor/tesseract.min.js') + '</span></div>' +
          '<div class="field" style="margin-bottom:12px;"><label>Choose Image to Scan (JPG/PNG)</label><input id="ocrFile" type="file" accept="image/*" class="input"></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="ocrRunBtn" ' + (hasOcr ? '' : 'disabled') + '>Run English OCR</button>' +
          (ocrProgress ? '<span class="field-hint" style="margin-left:12px;">' + esc(ocrProgress) + '</span>' : '') +
          '<p class="field-hint" style="margin-top:8px;">Note: First OCR run downloads English language traineddata (~10 MB) from Tesseract CDN if not cached locally.</p>' +
          (ocrResult ? '<div style="margin-top:14px;"><textarea id="ocrOutBox" class="textarea" rows="9">' + esc(ocrResult) + '</textarea><button type="button" class="btn btn-outline btn-sm" style="margin-top:8px;" id="ocrCopyBtn">Copy Text</button></div>' : '') +
        '</div>';
    }

    mount.innerHTML =
      '<div class="page-header no-print">' +
        '<div><h2>Smart PDF, OCR &amp; Lab Print Studio</h2><p>Real client-side document processing powered by local vendor libraries.</p></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<span class="badge ' + (hasPdfLib ? 'badge-ok' : 'badge-warn') + '">PDF-lib</span>' +
          '<span class="badge ' + (hasPdfJs ? 'badge-ok' : 'badge-warn') + '">PDF.js</span>' +
          '<span class="badge ' + (hasOcr ? 'badge-ok' : 'badge-warn') + '">Tesseract</span>' +
        '</div>' +
      '</div>' +
      '<div class="tab-bar no-print">' + tabs.map(([k, l]) => '<button type="button" class="tab-btn ' + (activeTab === k ? 'active' : '') + '" data-ptab="' + k + '">' + l + '</button>').join('') + '</div>' +
      body;

    mount.querySelectorAll('[data-ptab]').forEach((b) => b.onclick = () => { activeTab = b.getAttribute('data-ptab'); render(mount); });

    // Lab Studio handlers
    mount.querySelector('#lpFiles')?.addEventListener('change', (e) => {
      const exp = Number(mount.querySelector('#lpExpNum').value) || 1;
      const sz = mount.querySelector('#lpSize').value || 'medium';
      Array.from(e.target.files || []).forEach((f) => {
        const r = new FileReader();
        r.onload = () => { labItems.push({ type: 'img', src: String(r.result), label: f.name.replace(/\.[^/.]+$/, ''), size: sz, experiment: exp }); render(mount); };
        r.readAsDataURL(f);
      });
    });
    mount.querySelector('#lpAddTbl')?.addEventListener('click', () => {
      const exp = Number(mount.querySelector('#lpExpNum').value) || 1;
      const sz = mount.querySelector('#lpSize').value || 'medium';
      labItems.push({ type: 'table', label: 'Observation Table ' + (labItems.length + 1), size: sz, experiment: exp });
      render(mount);
    });
    mount.querySelector('#lpCols')?.addEventListener('change', (e) => { labCols = Number(e.target.value) || 2; render(mount); });
    mount.querySelector('#lpMargin')?.addEventListener('change', (e) => { labMargin = Number(e.target.value) || 16; render(mount); });
    mount.querySelector('#lpPrintBtn')?.addEventListener('click', () => window.print());
    mount.querySelector('#lpClearBtn')?.addEventListener('click', () => { labItems = []; render(mount); });
    mount.querySelectorAll('[data-lp-sz]').forEach((sel) => sel.onchange = () => { labItems[Number(sel.getAttribute('data-lp-sz'))].size = sel.value; render(mount); });
    mount.querySelectorAll('[data-lp-rm]').forEach((b) => b.onclick = () => { labItems.splice(Number(b.getAttribute('data-lp-rm')), 1); render(mount); });

    // Merge PDFs
    mount.querySelector('#pmRunBtn')?.addEventListener('click', async () => {
      const files = Array.from(mount.querySelector('#pmFiles').files || []);
      if (files.length < 2) { window.SW.toast('Select at least 2 PDF files to merge.', 'warn'); return; }
      const merged = await window.PDFLib.PDFDocument.create();
      for (const f of files) {
        const doc = await window.PDFLib.PDFDocument.load(await f.arrayBuffer());
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      downloadBytes(await merged.save({ useObjectStreams: true }), 'merged-semester-wallet.pdf');
    });

    // Split / Delete / Rotate / Rearrange / Compress
    mount.querySelector('#poRunBtn')?.addEventListener('click', async () => {
      const f = mount.querySelector('#poFile').files && mount.querySelector('#poFile').files[0];
      if (!f) { window.SW.toast('Choose a PDF file first.', 'warn'); return; }
      const action = mount.querySelector('#poAction').value;
      const spec = mount.querySelector('#poSpec').value.trim();
      const rot = Number(mount.querySelector('#poRot').value) || 0;
      const src = await window.PDFLib.PDFDocument.load(await f.arrayBuffer());
      const total = src.getPageCount();
      const selected = spec ? parsePageSpec(spec, total) : src.getPageIndices();

      if (action === 'compress') {
        downloadBytes(await src.save({ useObjectStreams: true }), 'optimized-' + f.name);
        return;
      }
      if (action === 'rotate') {
        selected.forEach((i) => {
          const p = src.getPage(i);
          p.setRotation(window.PDFLib.degrees((p.getRotation().angle + rot) % 360));
        });
        downloadBytes(await src.save({ useObjectStreams: true }), 'rotated-' + f.name);
        return;
      }
      const out = await window.PDFLib.PDFDocument.create();
      const keep = action === 'delete'
        ? src.getPageIndices().filter((i) => !selected.includes(i))
        : selected;
      if (!keep.length) { window.SW.toast('Resulting PDF would have 0 pages.', 'warn'); return; }
      const copied = await out.copyPages(src, keep);
      copied.forEach((p) => out.addPage(p));
      downloadBytes(await out.save({ useObjectStreams: true }), action + '-' + f.name);
    });

    // Images → PDF
    mount.querySelector('#i2pRunBtn')?.addEventListener('click', async () => {
      const files = Array.from(mount.querySelector('#i2pFiles').files || []);
      if (!files.length) { window.SW.toast('Select at least 1 JPG or PNG image.', 'warn'); return; }
      const pdf = await window.PDFLib.PDFDocument.create();
      const A4W = 595.28, A4H = 841.89, PAD = 28;
      for (const f of files) {
        const bytes = await f.arrayBuffer();
        const img = f.type === 'image/png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const scale = Math.min((A4W - PAD * 2) / img.width, (A4H - PAD * 2) / img.height);
        const w = img.width * scale, h = img.height * scale;
        const page = pdf.addPage([A4W, A4H]);
        page.drawImage(img, { x: (A4W - w) / 2, y: (A4H - h) / 2, width: w, height: h });
      }
      downloadBytes(await pdf.save({ useObjectStreams: true }), 'images-to-a4.pdf');
    });

    // PDF → Text
    mount.querySelector('#p2iExtractBtn')?.addEventListener('click', async () => {
      const f = mount.querySelector('#p2iFile').files && mount.querySelector('#p2iFile').files[0];
      if (!f) { window.SW.toast('Choose a PDF file first.', 'warn'); return; }
      const pdf = await window.pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += '--- Page ' + i + ' ---\n' + content.items.map((it) => it.str).join(' ') + '\n\n';
      }
      extractedText = text.trim() || 'No embedded text found (try OCR Scanner for scanned PDFs/images).';
      render(mount);
    });

    // PDF → Images
    mount.querySelector('#p2iRenderBtn')?.addEventListener('click', async () => {
      const f = mount.querySelector('#p2iFile').files && mount.querySelector('#p2iFile').files[0];
      if (!f) { window.SW.toast('Choose a PDF file first.', 'warn'); return; }
      const gallery = mount.querySelector('#p2iGallery');
      gallery.innerHTML = '';
      const pdf = await window.pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
      const limit = Math.min(pdf.numPages, 8);
      for (let i = 1; i <= limit; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 1.4 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const dataUrl = canvas.toDataURL('image/png');
        const box = document.createElement('div');
        box.className = 'card';
        box.style.padding = '10px';
        box.innerHTML = '<img src="' + dataUrl + '" style="border-radius:6px;border:1px solid var(--border-color);margin-bottom:6px;"><a class="btn btn-outline btn-sm" href="' + dataUrl + '" download="page-' + i + '.png">Download Page ' + i + ' PNG</a>';
        gallery.appendChild(box);
      }
    });

    // English OCR
    mount.querySelector('#ocrRunBtn')?.addEventListener('click', async () => {
      const f = mount.querySelector('#ocrFile').files && mount.querySelector('#ocrFile').files[0];
      if (!f) { window.SW.toast('Choose an image first.', 'warn'); return; }
      ocrProgress = 'Scanning...';
      render(mount);
      try {
        const res = await window.Tesseract.recognize(f, 'eng', {
          logger: (m) => { if (m.status) ocrProgress = m.status + (m.progress ? ' ' + Math.round(m.progress * 100) + '%' : ''); }
        });
        ocrResult = res && res.data && res.data.text ? res.data.text.trim() : 'No readable text detected.';
        ocrProgress = 'Completed';
      } catch (err) {
        ocrProgress = 'OCR failed (requires internet for first-time English model download): ' + (err.message || '');
      }
      render(mount);
    });
    mount.querySelector('#ocrCopyBtn')?.addEventListener('click', () => {
      if (navigator.clipboard) { navigator.clipboard.writeText(ocrResult); window.SW.toast('OCR text copied.', 'ok'); }
    });
  }

  window.SW_PdfTools = { render: render };
})();
