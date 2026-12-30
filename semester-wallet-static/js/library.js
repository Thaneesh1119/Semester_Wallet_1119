/* ============================================================
   SEMESTER WALLET 2.0 — LIBRARY, INHERITANCE, PERSONAL VAULT,
   RESOURCE REQUESTS & QUESTION PAPER ANALYSIS
   Uses IndexedDB for real local binary file storage.
   ============================================================ */

(function () {
  'use strict';

  const RESOURCE_TYPES = [
    'Handwritten Notes', 'Digital Notes', 'Authorised Textbook', 'Presentation',
    'Previous Question Paper', 'Important Questions', 'Assignment', 'Formula Sheet',
    'Revision Notes', 'Lab Manual', 'Programming Code', 'Viva Questions', 'Syllabus'
  ];

  const PERSONAL_FOLDERS = [
    'Certificates', 'Marksheets', 'Internship Certificates', 'Workshop Certificates',
    'Achievements', 'Competitions', 'Resumes', 'Project Reports', 'Personal Notes'
  ];

  let activeFilter = { query: '', type: '', sem: '', onlyBookmarked: false, onlyInherited: false, sort: 'newest', folder: '' };

  function pushRecent(id) {
    const list = (window.SW.data.recentlyOpened || []).filter((x) => x !== id);
    list.unshift(id);
    window.SW.data.recentlyOpened = list.slice(0, 10);
    window.SW.save();
  }

  function openUploadModal(scope, onDone) {
    const p = window.SW.data.profile;
    const esc = window.SW.esc;
    const isPersonal = scope === 'personal';
    const isPaper = scope === 'paper';
    const title = isPersonal ? 'Upload Personal Document' : (isPaper ? 'Add Question Paper' : 'Upload Academic Resource');

    window.SW.openModal(title,
      '<form id="resUploadForm" class="form-grid">' +
        '<div class="field col-span-full"><label for="ruFile">Choose File (PDF, Image, Text, Code — Max 15 MB)</label><input id="ruFile" type="file" class="input"></div>' +
        '<div class="field"><label for="ruTitle">Title *</label><input id="ruTitle" class="input" placeholder="e.g., Unit 2 Tree Notes" required></div>' +
        (isPersonal
          ? '<div class="field"><label for="ruFolder">Folder</label><select id="ruFolder" class="select">' + PERSONAL_FOLDERS.map((f) => '<option>' + esc(f) + '</option>').join('') + '</select></div>'
          : '<div class="field"><label for="ruType">Resource Type</label><select id="ruType" class="select">' + RESOURCE_TYPES.map((t) => '<option ' + (isPaper && t === 'Previous Question Paper' ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>'
        ) +
        '<div class="field"><label for="ruSubject">Subject</label><input id="ruSubject" class="input" placeholder="e.g., Data Structures"></div>' +
        '<div class="field"><label for="ruSem">Semester</label><select id="ruSem" class="select">' + window.SW.semesterOptionsHtml(p.currentSemester || 1, false) + '</select></div>' +
        '<div class="field"><label for="ruUnit">Unit / Module</label><input id="ruUnit" class="input" placeholder="e.g., Unit 1"></div>' +
        '<div class="field"><label for="ruYear">Academic Year</label><input id="ruYear" class="input" value="' + new Date().getFullYear() + '"></div>' +
        (!isPersonal
          ? '<div class="field"><label for="ruReg">Regulation</label><input id="ruReg" class="input" value="' + esc(p.regulation || '') + '" placeholder="e.g., R2021"></div>' +
            '<div class="field"><label for="ruBranch">Branch</label><input id="ruBranch" class="input" value="' + esc(p.branch || '') + '"></div>' +
            '<label class="checkbox-label col-span-full"><input type="checkbox" id="ruInherit"> I consent to share this resource voluntarily in the Academic Inheritance archive (disabled by default)</label>'
          : '<div class="col-span-full profile-notice">Personal documents are kept strictly separate from shared Academic Inheritance archives.</div>') +
        (isPaper ? '<div class="field col-span-full"><label for="ruText">Optional Extracted Paper Text (for instant Question Analysis)</label><textarea id="ruText" class="textarea" rows="4" placeholder="Paste questions here (one per line) to analyze repeated topics and marks..."></textarea></div>' : '') +
        '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="ruCancel">Cancel</button><button type="submit" class="btn btn-primary">Save to Wallet</button></div>' +
      '</form>',
      {
        onMount: (root, close) => {
          root.querySelector('#ruCancel').onclick = close;
          const fileIn = root.querySelector('#ruFile');
          const titleIn = root.querySelector('#ruTitle');
          fileIn.addEventListener('change', () => {
            const f = fileIn.files && fileIn.files[0];
            if (f && !titleIn.value.trim()) titleIn.value = f.name.replace(/\.[^/.]+$/, '');
          });

          root.querySelector('#resUploadForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const f = fileIn.files && fileIn.files[0];
            if (window.SW_Owner) {
              const upFeat = window.SW_Owner.getFeature('uploads');
              if (upFeat && upFeat.status === 'Disabled') {
                window.SW.toast('Uploads are temporarily paused.', 'warn');
                window.SW_Owner.recordAggregate('upload_fail');
                return;
              }
            }
            const maxMB = (window.SW_Owner && window.SW_Owner.store.storageLimits.maxUploadMB) || 15;
            if (f && f.size > maxMB * 1024 * 1024) {
              window.SW.toast('File exceeds ' + maxMB + ' MB upload limit.', 'warn');
              window.SW_Owner && window.SW_Owner.recordAggregate('upload_fail');
              return;
            }
            if (f) {
              const ext = (f.name.split('.').pop() || '').toLowerCase();
              const allowed = ((window.SW_Owner && window.SW_Owner.store.storageLimits.allowedFormats) || 'pdf,docx,pptx,xlsx,jpg,jpeg,png,txt,c,cpp,py,java')
                .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
              if (ext && allowed.length && !allowed.includes(ext) && ext !== 'jpeg') {
                window.SW.toast('Format .' + ext + ' is not in allowed formats.', 'warn');
                window.SW_Owner && window.SW_Owner.recordAggregate('upload_fail');
                return;
              }
            }
            let fileId = '';
            let storagePath = '';
            let textContent = root.querySelector('#ruText')?.value || '';
            const newResId = window.SW.uid('res');
            if (f) {
              // Upload to private Supabase Storage when cloud-authenticated
              if (window.SW_Cloud && window.SW_Cloud.isConfigured() && window.SW_Cloud.getUser()) {
                const upRes = await window.SW_Cloud.uploadAcademicFile(f, newResId);
                if (upRes.ok) storagePath = upRes.path;
                else window.SW.toast('Cloud upload note: ' + (upRes.error || 'saved locally'), 'warn');
              }
              fileId = window.SW.uid('blob');
              try {
                await window.SW.saveFileBlob(fileId, f);
                if (!textContent && /^text\/|json|javascript|python|csv/.test(f.type || '') || /\.(txt|md|py|js|c|cpp|java|html|css)$/i.test(f.name)) {
                  textContent = await f.text();
                }
              } catch (err) {
                window.SW.toast('Could not save binary file to IndexedDB. Metadata saved.', 'warn');
                window.SW_Owner && window.SW_Owner.recordAggregate('upload_fail');
                fileId = '';
              }
            }
            const inherited = !isPersonal && Boolean(root.querySelector('#ruInherit')?.checked);
            const uploaderId = window.SW_StudentExtras ? window.SW_StudentExtras.getCurrentUserId() : 'local_offline_user';
            const record = {
              id: newResId,
              uploaderId: uploaderId,
              uploaderName: p.name || 'Student',
              visibility: isPersonal ? 'private' : 'shared',
              storagePath: storagePath,
              hiddenByModeration: false,
              isOwnerPublished: false,
              description: '',
              scope: scope,
              folder: isPersonal ? root.querySelector('#ruFolder').value : '',
              title: titleIn.value.trim(),
              type: isPersonal ? root.querySelector('#ruFolder').value : root.querySelector('#ruType').value,
              university: p.university || '',
              college: p.college || '',
              regulation: isPersonal ? '' : (root.querySelector('#ruReg')?.value.trim() || ''),
              branch: isPersonal ? '' : (root.querySelector('#ruBranch')?.value.trim() || ''),
              semester: Number(root.querySelector('#ruSem').value) || 1,
              subject: root.querySelector('#ruSubject').value.trim(),
              unit: root.querySelector('#ruUnit').value.trim(),
              year: root.querySelector('#ruYear').value.trim(),
              fileName: f ? f.name : '',
              mimeType: f ? f.type : '',
              size: f ? f.size : 0,
              fileId: fileId,
              textContent: textContent,
              bookmarked: false,
              favorite: false,
              inherited: inherited,
              contributor: inherited ? (p.name || 'Anonymous Scholar') : '',
              verified: false,
              ratingSum: 0,
              ratingCount: 0,
              reported: false,
              downloads: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            window.SW.data.resources.unshift(record);
            if (window.SW_Sync && window.SW_Cloud && window.SW_Cloud.getUser()) {
              window.SW_Sync.saveResourceMetadataCloud(record);
            }
            if (inherited) {
              window.SW.data.contributions.unshift({ id: window.SW.uid('cnt'), resourceId: record.id, title: record.title, type: record.type, ts: record.createdAt });
            }
            window.SW_Owner && window.SW_Owner.recordAggregate('upload_ok');
            window.SW.save();
            window.SW.toast('Saved "' + record.title + '" to your wallet.', 'ok');
            close();
            if (onDone) onDone();
          });
        }
      }
    );
  }

  async function previewResource(res) {
    pushRecent(res.id);
    const esc = window.SW.esc;
    const blobRec = res.fileId ? await window.SW.getFileBlob(res.fileId) : null;
    let body = '<p class="field-hint" style="margin-bottom:12px;">' + esc(res.subject || 'General') + ' • Sem ' + esc(res.semester) + ' • ' + esc(res.type) + (res.regulation ? ' • Reg ' + esc(res.regulation) : '') + '</p>';

    if (blobRec && blobRec.blob) {
      const url = URL.createObjectURL(blobRec.blob);
      const mime = blobRec.type || res.mimeType || '';
      if (mime.startsWith('image/')) {
        body += '<img src="' + url + '" alt="' + esc(res.title) + '" style="max-height:60vh;margin:0 auto;border-radius:10px;border:1px solid var(--border-color);">';
      } else if (mime === 'application/pdf') {
        body += '<iframe src="' + url + '" style="width:100%;height:60vh;border:1px solid var(--border-color);border-radius:10px;" title="PDF preview"></iframe>';
      } else if (res.textContent) {
        body += '<pre style="max-height:55vh;overflow:auto;background:var(--bg-surface-alt);padding:14px;border-radius:10px;font-size:13px;white-space:pre-wrap;">' + esc(res.textContent.slice(0, 12000)) + '</pre>';
      } else {
        body += '<div class="empty-state"><p>Preview unavailable for this binary format. Download to open locally.</p></div>';
      }
      window.SW.openModal(res.title, body, { large: true, onClose: () => URL.revokeObjectURL(url) });
    } else if (res.textContent) {
      body += '<pre style="max-height:55vh;overflow:auto;background:var(--bg-surface-alt);padding:14px;border-radius:10px;font-size:13px;white-space:pre-wrap;">' + esc(res.textContent) + '</pre>';
      window.SW.openModal(res.title, body, { large: true });
    } else {
      body += '<div class="empty-state"><p>Metadata-only record (no file attached).</p></div>';
      window.SW.openModal(res.title, body);
    }
  }

  async function downloadResource(res, sourceBtn) {
    // Prefer signed URL from private Supabase Storage when cloud-backed
    if (res.storagePath && window.SW_Cloud && window.SW_Cloud.isConfigured() && window.SW_Cloud.getUser()) {
      const signed = await window.SW_Cloud.getSignedDownloadUrl(res.storagePath, 120);
      if (signed.ok && signed.url) {
        const a = document.createElement('a');
        a.href = signed.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.download = res.fileName || res.title;
        document.body.appendChild(a);
        a.click();
        a.remove();
        res.downloads = (res.downloads || 0) + 1;
        window.SW.data.downloadsCount = (window.SW.data.downloadsCount || 0) + 1;
        window.SW.save();
        if (window.SW_Anim && sourceBtn) window.SW_Anim.carryToDownload(sourceBtn, 'Downloaded');
        window.SW.toast('Downloading ' + (res.fileName || res.title), 'ok');
        return;
      }
    }
    const blobRec = res.fileId ? await window.SW.getFileBlob(res.fileId) : null;
    if (!blobRec && !res.textContent) {
      window.SW.toast('No file attached to download.', 'warn');
      return;
    }
    const blob = blobRec ? blobRec.blob : new Blob([res.textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName || (res.title + '.txt');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    res.downloads = (res.downloads || 0) + 1;
    window.SW.data.downloadsCount = (window.SW.data.downloadsCount || 0) + 1;
    window.SW.save();
    if (window.SW_Anim && sourceBtn) window.SW_Anim.carryToDownload(sourceBtn, 'Downloaded');
    window.SW.toast('Downloading ' + (res.fileName || res.title), 'ok');
  }

  function render(mount, scope) {
    const isPersonal = scope === 'personal';
    const esc = window.SW.esc;
    const p = window.SW.data.profile;
    const baseList = (window.SW.data.resources || []).filter((r) => {
      if (r.deletedAt) return false;
      if (isPersonal) {
        return r.scope === 'personal' && (!window.SW_StudentExtras || window.SW_StudentExtras.isOwnFile(r));
      }
      if (r.hiddenByModeration && (!window.SW_StudentExtras || !window.SW_StudentExtras.isOwnFile(r))) return false;
      return r.scope === 'library' || r.scope === 'paper';
    });

    let filtered = baseList.filter((r) => {
      if (activeFilter.query && !(r.title + ' ' + r.subject + ' ' + r.type + ' ' + r.unit + ' ' + r.regulation).toLowerCase().includes(activeFilter.query.toLowerCase())) return false;
      if (!isPersonal && activeFilter.type && r.type !== activeFilter.type) return false;
      if (isPersonal && activeFilter.folder && r.folder !== activeFilter.folder) return false;
      if (activeFilter.sem && String(r.semester) !== activeFilter.sem) return false;
      if (activeFilter.onlyBookmarked && !(isPersonal ? r.favorite : r.bookmarked)) return false;
      if (!isPersonal && activeFilter.onlyInherited && !r.inherited) return false;
      return true;
    });

    if (activeFilter.sort === 'name') filtered.sort((a, b) => a.title.localeCompare(b.title));
    else if (activeFilter.sort === 'downloads') filtered.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    else filtered.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>' + (isPersonal ? 'Personal Document Wallet' : 'Academic Library & Inheritance') + '</h2>' +
        '<p>' + (isPersonal ? 'Private vault strictly separated from shared archives — certificates, marksheets, resumes & reports.' : 'Organize notes, textbooks, manuals, and voluntary batch inheritance archives in IndexedDB.') + '</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="libraryUploadBtn">+ Upload ' + (isPersonal ? 'Document' : 'Resource') + '</button>' +
      '</div>' +

      (isPersonal
        ? '<div class="profile-notice" style="margin-bottom:16px;"><svg class="icon icon-sm" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg><span>Files stay private on this device in browser IndexedDB. Remember to back up important certificates offline because clearing browser data removes local files.</span></div>'
        : '') +

      '<div class="filter-bar">' +
        '<input type="search" id="libSearchIn" class="input" placeholder="Search title, subject, unit..." value="' + esc(activeFilter.query) + '">' +
        (isPersonal
          ? '<select id="libFolderSel" class="select"><option value="">All Folders</option>' + PERSONAL_FOLDERS.map((f) => '<option ' + (activeFilter.folder === f ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select>'
          : '<select id="libTypeSel" class="select"><option value="">All Types</option>' + RESOURCE_TYPES.map((t) => '<option ' + (activeFilter.type === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>'
        ) +
        '<select id="libSemSel" class="select">' + window.SW.semesterOptionsHtml(activeFilter.sem, true) + '</select>' +
        '<select id="libSortSel" class="select"><option value="newest" ' + (activeFilter.sort === 'newest' ? 'selected' : '') + '>Newest</option><option value="name" ' + (activeFilter.sort === 'name' ? 'selected' : '') + '>A–Z</option><option value="downloads" ' + (activeFilter.sort === 'downloads' ? 'selected' : '') + '>Most Downloaded</option></select>' +
        '<button type="button" class="btn btn-sm ' + (activeFilter.onlyBookmarked ? 'btn-primary' : 'btn-outline') + '" id="libBmToggle">' + (isPersonal ? 'Favorites' : 'Bookmarked') + '</button>' +
        (!isPersonal ? '<button type="button" class="btn btn-sm ' + (activeFilter.onlyInherited ? 'btn-primary' : 'btn-outline') + '" id="libInhToggle">Inherited Only</button>' : '') +
      '</div>' +

      (filtered.length
        ? '<div id="libCardsContainer" class="grid-3">' + filtered.map((r) => {
            const outdated = !isPersonal && p.regulation && r.regulation && r.regulation.toLowerCase() !== p.regulation.toLowerCase();
            const avgRate = r.ratingCount ? (r.ratingSum / r.ratingCount).toFixed(1) : null;
            return (
              '<article class="card" style="display:flex;flex-direction:column;gap:10px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
                  '<span class="badge">' + esc(r.type) + '</span>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-bm-res="' + esc(r.id) + '" title="Bookmark">' + ((isPersonal ? r.favorite : r.bookmarked) ? '★' : '☆') + '</button>' +
                '</div>' +
                '<div>' +
                  '<h3 style="font-family:var(--font-serif);font-size:18px;margin-bottom:4px;">' + esc(r.title) + '</h3>' +
                  '<div class="field-hint">' + esc(r.subject || 'General') + ' • Sem ' + esc(r.semester) + (r.unit ? ' • ' + esc(r.unit) : '') + (r.year ? ' • ' + esc(r.year) : '') + '</div>' +
                '</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
                  (r.isOwnerPublished ? '<span class="badge badge-burgundy">Owner Published</span>' : '') +
                  (r.inherited ? '<span class="badge badge-burgundy">Inherited • ' + esc(r.contributor || 'Senior') + '</span>' : '') +
                  (r.hiddenByModeration ? '<span class="badge badge-warn">Hidden from Public (Review)</span>' : '') +
                  (outdated ? '<span class="badge badge-warn">Regulation ' + esc(r.regulation) + ' (Check Syllabus)</span>' : '') +
                  (r.size ? '<span class="badge">' + window.SW.formatBytes(r.size) + '</span>' : '') +
                  (avgRate ? '<span class="badge badge-ok">★ ' + avgRate + '</span>' : '') +
                  (r.reported ? '<span class="badge badge-danger">Flagged</span>' : '') +
                '</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:10px;border-top:1px solid var(--border-color);">' +
                  '<button type="button" class="btn btn-primary btn-sm" data-prev-res="' + esc(r.id) + '">Preview</button>' +
                  '<button type="button" class="btn btn-outline btn-sm" data-dl-res="' + esc(r.id) + '">Download</button>' +
                  ((!window.SW_StudentExtras || window.SW_StudentExtras.isOwnFile(r)) && !r.isOwnerPublished ? '<button type="button" class="btn btn-ghost btn-sm" data-ren-res="' + esc(r.id) + '">Rename</button>' : '') +
                  (!isPersonal && r.inherited ? '<button type="button" class="btn btn-ghost btn-sm" data-rate-res="' + esc(r.id) + '">Rate</button>' : '') +
                  (!isPersonal && !r.isOwnerPublished ? '<button type="button" class="btn btn-ghost btn-sm" data-rep-res="' + esc(r.id) + '">Report</button>' : '') +
                  ((!window.SW_StudentExtras || window.SW_StudentExtras.isOwnFile(r)) && !r.isOwnerPublished ? '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-res="' + esc(r.id) + '">Del</button>' : '') +
                '</div>' +
              '</article>'
            );
          }).join('') + '</div>'
        : '<div class="empty-state"><h4>No ' + (isPersonal ? 'personal documents' : 'academic resources') + ' found</h4><p>Upload notes, PDFs, images, or code files directly into local browser storage.</p><button type="button" class="btn btn-primary btn-sm" id="libEmptyUpBtn">Upload First File</button></div>');

    const up = () => openUploadModal(scope, () => render(mount, scope));
    mount.querySelector('#libraryUploadBtn').onclick = up;
    mount.querySelector('#libEmptyUpBtn')?.addEventListener('click', up);
    // Preserve search input focus & cursor position while typing (filter cards in-place)
    mount.querySelector('#libSearchIn').addEventListener('input', (e) => {
      activeFilter.query = e.target.value;
      const q = activeFilter.query.trim().toLowerCase();
      const cards = mount.querySelectorAll('#libCardsContainer article.card');
      cards.forEach((card) => {
        card.hidden = Boolean(q && !card.textContent.toLowerCase().includes(q));
      });
    });
    mount.querySelector('#libSemSel').addEventListener('change', (e) => { activeFilter.sem = e.target.value; render(mount, scope); });
    mount.querySelector('#libSortSel').addEventListener('change', (e) => { activeFilter.sort = e.target.value; render(mount, scope); });
    mount.querySelector('#libBmToggle').addEventListener('click', () => { activeFilter.onlyBookmarked = !activeFilter.onlyBookmarked; render(mount, scope); });
    mount.querySelector('#libTypeSel')?.addEventListener('change', (e) => { activeFilter.type = e.target.value; render(mount, scope); });
    mount.querySelector('#libFolderSel')?.addEventListener('change', (e) => { activeFilter.folder = e.target.value; render(mount, scope); });
    mount.querySelector('#libInhToggle')?.addEventListener('click', () => { activeFilter.onlyInherited = !activeFilter.onlyInherited; render(mount, scope); });

    mount.querySelectorAll('[data-bm-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-bm-res'));
      if (r) {
        if (isPersonal) r.favorite = !r.favorite;
        else {
          r.bookmarked = !r.bookmarked;
          window.SW_Sync && window.SW_Sync.toggleBookmarkCloud(r.id, r.bookmarked);
        }
        window.SW.save(); render(mount, scope);
      }
    });
    mount.querySelectorAll('[data-prev-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-prev-res'));
      if (r) previewResource(r);
    });
    mount.querySelectorAll('[data-dl-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-dl-res'));
      if (r) downloadResource(r, b);
    });
    mount.querySelectorAll('[data-ren-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-ren-res'));
      if (!r || (window.SW_StudentExtras && !window.SW_StudentExtras.isOwnFile(r))) {
        window.SW.toast('Strict ownership: only the original uploader can rename this file.', 'danger');
        return;
      }
      window.SW.openModal('Rename Resource',
        '<input id="renResIn" class="input" value="' + esc(r.title) + '">' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline" id="renCancel">Cancel</button><button type="button" class="btn btn-primary" id="renSave">Rename</button></div>',
        { onMount: (root, close) => {
          root.querySelector('#renCancel').onclick = close;
          root.querySelector('#renSave').onclick = () => {
            const val = root.querySelector('#renResIn').value.trim();
            if (val) { r.title = val; r.updatedAt = new Date().toISOString(); window.SW.save(); close(); render(mount, scope); }
          };
        }});
    });
    mount.querySelectorAll('[data-rate-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-rate-res'));
      if (!r) return;
      r.ratingSum = (r.ratingSum || 0) + 5;
      r.ratingCount = (r.ratingCount || 0) + 1;
      window.SW.save();
      window.SW.toast('Rated "' + r.title + '" helpful (5/5).', 'ok');
      render(mount, scope);
    });
    mount.querySelectorAll('[data-rep-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-rep-res'));
      if (!r) return;
      window.SW.openModal('Report Shared Resource',
        '<form id="repResForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Reason</label><select id="rpReason" class="select"><option>Incorrect information</option><option>Duplicate resource</option><option>Broken document</option><option>Copyright concern</option><option>Irrelevant material</option><option>Inappropriate content</option><option>Suspicious file</option></select></div>' +
          '<div class="field col-span-full"><label>Details</label><textarea id="rpDetails" class="textarea" rows="3"></textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="rpCancel">Cancel</button><button type="submit" class="btn btn-danger">Submit Report</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#rpCancel').onclick = close;
          root.querySelector('#repResForm').onsubmit = (e) => {
            e.preventDefault();
            r.reported = true;
            window.SW.save();
            if (window.SW_Owner) {
              window.SW_Owner.store.reports.unshift({
                id: window.SW.uid('rep'), resourceId: r.id, resourceTitle: r.title,
                uploaderName: r.uploaderName || 'Student', reason: root.querySelector('#rpReason').value,
                details: window.SW_Owner.sanitizeText(root.querySelector('#rpDetails').value),
                status: 'open', ts: new Date().toISOString()
              });
              window.SW_Owner.pushOwnerNotif('Resource Reported', r.title + ' — ' + root.querySelector('#rpReason').value, 'important', 'reports');
              window.SW_Owner.saveStore();
              window.SW_Sync && window.SW_Sync.submitReportCloud({ resourceId: r.id, reason: root.querySelector('#rpReason').value, details: window.SW_Owner.sanitizeText(root.querySelector('#rpDetails').value) });
            }
            window.SW.toast('Report submitted for moderation review.', 'warn');
            close(); render(mount, scope);
          };
        }});
    });
    mount.querySelectorAll('[data-del-res]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.resources.find((x) => x.id === b.getAttribute('data-del-res'));
      if (!r) return;
      if (window.SW_StudentExtras && !window.SW_StudentExtras.isOwnFile(r)) {
        window.SW.toast('Strict ownership: only the original uploader can delete this file.', 'danger');
        return;
      }
      window.SW.confirmDialog('Move to personal recycle bin?', 'Move "' + r.title + '" to your personal recycle bin? You can restore it anytime from My Uploads.', () => {
        r.deletedAt = new Date().toISOString();
        window.SW.save();
        render(mount, scope);
      }, 'Move to Bin');
    });
  }

  /* ---- Previous Question Paper Analysis ---- */
  function analyzePaperTexts(papers) {
    const stop = new Set(['the','and','for','with','from','that','this','what','how','why','explain','define','describe','write','short','notes','brief','using','into','about','are','was','were','give','list','marks','part','unit','question','answer','discuss','show','compare','between','diagram','suitable','example','neat','sketch']);
    const lineCounts = {};
    const wordCounts = {};
    const unitCounts = {};

    papers.forEach((p) => {
      const txt = (p.textContent || '').trim();
      if (!txt) return;
      txt.split(/\n+/).forEach((raw) => {
        const line = raw.trim();
        if (line.length < 8) return;
        const norm = line.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        if (!lineCounts[norm]) lineCounts[norm] = { text: line, count: 0, sources: [] };
        lineCounts[norm].count++;
        if (!lineCounts[norm].sources.includes(p.title)) lineCounts[norm].sources.push(p.title);

        const um = line.match(/unit\s*[-:]?\s*([1-5ivx]+)/i);
        if (um) {
          const uk = 'Unit ' + um[1].toUpperCase();
          unitCounts[uk] = (unitCounts[uk] || 0) + 1;
        }
        norm.split(' ').forEach((w) => {
          if (w.length >= 4 && !stop.has(w) && isNaN(Number(w))) {
            wordCounts[w] = (wordCounts[w] || 0) + 1;
          }
        });
      });
    });

    const repeated = Object.values(lineCounts).filter((x) => x.count >= 2).sort((a, b) => b.count - a.count).slice(0, 12);
    const topics = Object.entries(wordCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { repeated, topics, unitCounts };
  }

  function renderPapers(mount) {
    const esc = window.SW.esc;
    const papers = (window.SW.data.resources || []).filter((r) => r.scope === 'paper' || r.type === 'Previous Question Paper');
    const analysis = analyzePaperTexts(papers);

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Previous Question Papers &amp; Analysis</h2><p>Analyze repeated questions, frequent topic keywords, and unit weightage across your saved papers.</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="addPaperBtn">+ Add Question Paper</button>' +
      '</div>' +
      '<div class="profile-notice" style="margin-bottom:18px;"><span><strong>Important:</strong> Historical trend analysis helps prioritize revision. It does not guarantee future examination questions.</span></div>' +

      '<div class="grid-asymmetric" style="margin-bottom:20px;">' +
        '<div class="card"><div class="card-head"><h3>Top Topic Keyword Frequency</h3></div><div class="chart-box"><canvas id="paperTopicCanvas"></canvas></div></div>' +
        '<div class="card"><div class="card-head"><h3>Repeated Questions Found</h3><span class="badge">' + analysis.repeated.length + '</span></div>' +
          (analysis.repeated.length
            ? '<div class="item-list" style="max-height:220px;overflow-y:auto;">' + analysis.repeated.map((q) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(q.text) + '</strong><span>Sources: ' + esc(q.sources.join(', ')) + '</span></div><span class="badge badge-burgundy">' + q.count + '×</span></div>').join('') + '</div>'
            : '<div class="empty-state" style="padding:20px;"><p>Add 2+ question papers with extracted text (or paste questions) to detect repeated questions.</p></div>') +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3>Saved Question Papers (' + papers.length + ')</h3></div>' +
        (papers.length
          ? '<div class="item-list">' + papers.map((p) =>
              '<div class="item-row"><div class="item-row-main"><strong>' + esc(p.title) + '</strong><span>' + esc(p.subject || 'General') + ' • Year ' + esc(p.year || '-') + ' • ' + (p.textContent ? p.textContent.split('\n').length + ' text lines' : 'No extracted text') + '</span></div>' +
              '<div style="display:flex;gap:6px;"><button type="button" class="btn btn-outline btn-sm" data-prev-paper="' + esc(p.id) + '">View</button><button type="button" class="btn btn-ghost btn-sm" data-edit-ptxt="' + esc(p.id) + '">Paste Text</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-paper="' + esc(p.id) + '">Del</button></div></div>'
            ).join('') + '</div>'
          : '<div class="empty-state"><h4>No question papers saved yet</h4><p>Upload PDFs or add papers with pasted questions to unlock topic analysis.</p></div>') +
      '</div>';

    setTimeout(() => {
      const c = mount.querySelector('#paperTopicCanvas');
      if (!c) return;
      const ctx = c.getContext('2d');
      const w = c.width = c.parentElement.clientWidth || 460;
      const h = c.height = 220;
      ctx.clearRect(0, 0, w, h);
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (!analysis.topics.length) {
        ctx.fillStyle = isDark ? '#E8D5B7' : '#845458';
        ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Paste paper text to generate topic frequency chart.', w / 2, h / 2);
        return;
      }
      const maxC = analysis.topics[0][1];
      const barW = Math.max(18, (w - 60) / analysis.topics.length - 8);
      analysis.topics.forEach(([word, cnt], i) => {
        const bh = (cnt / maxC) * (h - 56);
        const x = 32 + i * (barW + 8);
        const y = h - 30 - bh;
        ctx.fillStyle = isDark ? '#E8D5B7' : '#790B13';
        ctx.fillRect(x, y, barW, bh);
        ctx.fillStyle = isDark ? '#FFF0DC' : '#45060D';
        ctx.font = '10.5px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(String(cnt), x + barW / 2, y - 5);
        ctx.fillText(word.slice(0, 8), x + barW / 2, h - 12);
      });
    }, 30);

    mount.querySelector('#addPaperBtn').onclick = () => openUploadModal('paper', () => renderPapers(mount));
    mount.querySelectorAll('[data-prev-paper]').forEach((b) => b.onclick = () => {
      const p = papers.find((x) => x.id === b.getAttribute('data-prev-paper'));
      if (p) previewResource(p);
    });
    mount.querySelectorAll('[data-edit-ptxt]').forEach((b) => b.onclick = () => {
      const p = papers.find((x) => x.id === b.getAttribute('data-edit-ptxt'));
      if (!p) return;
      window.SW.openModal('Paste Paper Questions — ' + p.title,
        '<textarea id="ptxtArea" class="textarea" rows="10" placeholder="One question per line...">' + esc(p.textContent || '') + '</textarea>' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline" id="ptCancel">Cancel</button><button type="button" class="btn btn-primary" id="ptSave">Save &amp; Analyze</button></div>',
        { onMount: (root, close) => {
          root.querySelector('#ptCancel').onclick = close;
          root.querySelector('#ptSave').onclick = () => { p.textContent = root.querySelector('#ptxtArea').value; window.SW.save(); close(); renderPapers(mount); };
        }});
    });
    mount.querySelectorAll('[data-del-paper]').forEach((b) => b.onclick = () => {
      const id = b.getAttribute('data-del-paper');
      window.SW.confirmDialog('Delete question paper?', 'Remove this paper record?', () => {
        window.SW.data.resources = window.SW.data.resources.filter((x) => x.id !== id);
        window.SW.save(); renderPapers(mount);
      }, 'Delete');
    });
  }

  /* ---- Resource Request System ---- */
  function renderRequests(mount) {
    const esc = window.SW.esc;
    const reqs = window.SW.data.requests || [];

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Resource Requests</h2><p>Request missing notes, papers, or lab manuals. Duplicate subject requests are flagged automatically.</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="newReqBtn">+ Create Request</button>' +
      '</div>' +
      (reqs.length
        ? '<div class="item-list">' + reqs.map((r) =>
            '<div class="item-row">' +
              '<div class="item-row-main"><strong>' + esc(r.title) + '</strong><span>' + esc(r.subject) + ' • Sem ' + esc(r.semester) + (r.description ? ' • ' + esc(r.description) : '') + '</span></div>' +
              '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-outline btn-sm" data-upv-req="' + esc(r.id) + '">▲ ' + (r.upvotes || 0) + '</button>' +
                (r.fulfilled
                  ? '<span class="badge badge-ok">Fulfilled</span>'
                  : '<button type="button" class="btn btn-primary btn-sm" data-ful-req="' + esc(r.id) + '">Fulfill</button>') +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-del-req="' + esc(r.id) + '">Del</button>' +
              '</div>' +
            '</div>'
          ).join('') + '</div>'
        : '<div class="empty-state"><h4>No resource requests yet</h4><p>Need a missing unit note or question paper? Create a local draft request here.</p></div>');

    mount.querySelector('#newReqBtn').onclick = () => {
      window.SW.openModal('Request Academic Resource',
        '<form id="reqForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Title *</label><input id="rqTitle" class="input" placeholder="e.g., Unit 3 DBMS Solved Paper" required></div>' +
          '<div class="field"><label>Subject *</label><input id="rqSubj" class="input" required></div>' +
          '<div class="field"><label>Semester</label><select id="rqSem" class="select">' + window.SW.semesterOptionsHtml(window.SW.data.profile.currentSemester || 1, false) + '</select></div>' +
          '<div class="field col-span-full"><label>Details</label><textarea id="rqDesc" class="textarea" rows="3"></textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="rqCancel">Cancel</button><button type="submit" class="btn btn-primary">Post Request</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#rqCancel').onclick = close;
          root.querySelector('#reqForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const title = root.querySelector('#rqTitle').value.trim();
            const subj = root.querySelector('#rqSubj').value.trim();
            const dup = window.SW.data.requests.some((x) => x.title.toLowerCase() === title.toLowerCase() && x.subject.toLowerCase() === subj.toLowerCase());
            if (dup) { window.SW.toast('A matching request already exists — upvote it instead.', 'warn'); return; }
            window.SW.data.requests.unshift({
              id: window.SW.uid('req'), title: title, subject: subj, semester: Number(root.querySelector('#rqSem').value) || 1,
              description: root.querySelector('#rqDesc').value.trim(), upvotes: 1, fulfilled: false, createdAt: new Date().toISOString()
            });
            window.SW.save(); close(); renderRequests(mount);
          });
        }});
    };
    mount.querySelectorAll('[data-upv-req]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.requests.find((x) => x.id === b.getAttribute('data-upv-req'));
      if (r) { r.upvotes = (r.upvotes || 0) + 1; window.SW.save(); renderRequests(mount); }
    });
    mount.querySelectorAll('[data-ful-req]').forEach((b) => b.onclick = () => {
      const r = window.SW.data.requests.find((x) => x.id === b.getAttribute('data-ful-req'));
      if (r) {
        r.fulfilled = true;
        window.SW.addNotification('Request Fulfilled', '"' + r.title + '" was marked fulfilled.', 'ok');
        window.SW.save();
        renderRequests(mount);
      }
    });
    mount.querySelectorAll('[data-del-req]').forEach((b) => b.onclick = () => {
      window.SW.data.requests = window.SW.data.requests.filter((x) => x.id !== b.getAttribute('data-del-req'));
      window.SW.save(); renderRequests(mount);
    });
  }

  window.SW_Library = {
    render: render,
    renderPapers: renderPapers,
    renderRequests: renderRequests,
    openUploadModal: openUploadModal
  };
})();
