/* ============================================================
   SEMESTER WALLET 2.0 — MY UPLOADS, PERSONAL RECYCLE BIN,
   FEEDBACK, FEATURE VOTING & ANNOUNCEMENTS (STUDENT-FACING)
   Enforces strict uploader ownership on every action.
   ============================================================ */

(function () {
  'use strict';

  function getCurrentUserId() {
    const p = window.SW.data.profile || {};
    if (p.userId) return p.userId;
    if (p.email) return 'local_' + p.email.toLowerCase();
    return 'local_offline_user';
  }

  function isOwnFile(res) {
    const uid = getCurrentUserId();
    // Strict rule: website owner NEVER owns another user's uploaded file
    if (!res.uploaderId) return !res.isOwnerPublished;
    return res.uploaderId === uid;
  }

  function renderMyUploads(mount) {
    const esc = window.SW.esc;
    const uid = getCurrentUserId();
    const all = window.SW.data.resources || [];
    const active = all.filter((r) => !r.deletedAt && isOwnFile(r) && !r.isOwnerPublished);
    const bin = all.filter((r) => r.deletedAt && isOwnFile(r) && !r.isOwnerPublished);

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>My Uploads &amp; Personal Recycle Bin</h2><p>Manage only the academic files you personally uploaded. No other user—including the website owner—can modify or delete your originals.</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="muUploadBtn">+ Upload New File</button>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px;">' +
        '<div class="card-head"><h3>My Active Uploads (' + active.length + ')</h3></div>' +
        (active.length
          ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Subject</th><th>Visibility</th><th>Size</th><th>Downloads</th><th>Actions</th></tr></thead><tbody>' +
            active.map((r) =>
              '<tr><td><strong>' + esc(r.title) + '</strong><div class="field-hint">' + window.SW.formatDate(r.createdAt) + (r.description ? ' • ' + esc(r.description) : '') + '</div></td>' +
              '<td>' + esc(r.subject || 'General') + '</td>' +
              '<td><span class="badge ' + (r.visibility === 'shared' ? 'badge-ok' : '') + '">' + esc(r.visibility || (r.scope === 'personal' ? 'private' : 'shared')) + '</span></td>' +
              '<td>' + window.SW.formatBytes(r.size || 0) + '</td>' +
              '<td>' + (r.downloads || 0) + '</td>' +
              '<td style="white-space:nowrap;">' +
                '<button type="button" class="btn btn-outline btn-sm" data-mu-edit="' + esc(r.id) + '">Edit</button> ' +
                '<button type="button" class="btn btn-ghost btn-sm" data-mu-vis="' + esc(r.id) + '">' + (r.visibility === 'shared' ? 'Make Private' : 'Share') + '</button> ' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-mu-del="' + esc(r.id) + '">Delete</button>' +
              '</td></tr>'
            ).join('') + '</tbody></table></div>'
          : '<div class="empty-state"><p>You have not uploaded any files yet. Supported formats: PDF, DOCX, PPTX, XLSX, JPG, PNG, TXT, C, C++, Python, Java.</p></div>') +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3>Personal Recycle Bin (' + bin.length + ')</h3><span class="field-hint">Separate from Owner Recycle Bin</span></div>' +
        (bin.length
          ? '<div class="item-list">' + bin.map((r) =>
              '<div class="item-row"><div class="item-row-main"><strong>' + esc(r.title) + '</strong><span>Deleted ' + window.SW.formatDate(r.deletedAt) + '</span></div>' +
              '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-outline btn-sm" data-mu-rest="' + esc(r.id) + '">Restore</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);" data-mu-perm="' + esc(r.id) + '">Delete Forever</button></div></div>'
            ).join('') + '</div>'
          : '<p class="field-hint">Your personal recycle bin is empty.</p>') +
      '</div>';

    mount.querySelector('#muUploadBtn').onclick = () => window.SW_Library.openUploadModal('library', () => renderMyUploads(mount));
    mount.querySelectorAll('[data-mu-edit]').forEach((b) => b.onclick = () => {
      const r = all.find((x) => x.id === b.getAttribute('data-mu-edit'));
      if (!r || !isOwnFile(r)) { window.SW.toast('You can only edit your own uploaded files.', 'danger'); return; }
      window.SW.openModal('Edit My Upload',
        '<form id="muEdForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Title *</label><input id="meTitle" class="input" value="' + esc(r.title) + '" required></div>' +
          '<div class="field col-span-full"><label>Description</label><textarea id="meDesc" class="textarea" rows="3">' + esc(r.description || '') + '</textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="meCancel">Cancel</button><button type="submit" class="btn btn-primary">Save Changes</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#meCancel').onclick = close;
          root.querySelector('#muEdForm').onsubmit = (e) => {
            e.preventDefault();
            r.title = root.querySelector('#meTitle').value.trim();
            r.description = root.querySelector('#meDesc').value.trim();
            r.updatedAt = new Date().toISOString();
            window.SW.save(); close(); renderMyUploads(mount);
          };
        }});
    });
    mount.querySelectorAll('[data-mu-vis]').forEach((b) => b.onclick = () => {
      const r = all.find((x) => x.id === b.getAttribute('data-mu-vis'));
      if (!r || !isOwnFile(r)) return;
      r.visibility = r.visibility === 'shared' ? 'private' : 'shared';
      r.scope = r.visibility === 'private' ? 'personal' : 'library';
      r.updatedAt = new Date().toISOString();
      window.SW.save(); renderMyUploads(mount);
    });
    mount.querySelectorAll('[data-mu-del]').forEach((b) => b.onclick = () => {
      const r = all.find((x) => x.id === b.getAttribute('data-mu-del'));
      if (!r || !isOwnFile(r)) return;
      window.SW.confirmDialog('Move to personal recycle bin?', 'You can restore "' + r.title + '" from your recycle bin anytime before permanent deletion.', () => {
        r.deletedAt = new Date().toISOString();
        window.SW.save(); renderMyUploads(mount);
      }, 'Move to Bin');
    });
    mount.querySelectorAll('[data-mu-rest]').forEach((b) => b.onclick = () => {
      const r = all.find((x) => x.id === b.getAttribute('data-mu-rest'));
      if (r && isOwnFile(r)) { delete r.deletedAt; window.SW.save(); renderMyUploads(mount); }
    });
    mount.querySelectorAll('[data-mu-perm]').forEach((b) => b.onclick = () => {
      const r = all.find((x) => x.id === b.getAttribute('data-mu-perm'));
      if (!r || !isOwnFile(r)) return;
      window.SW.confirmDialog('Delete forever?', 'Permanently delete your file "' + r.title + '"?', async () => {
        if (r.fileId) await window.SW.deleteFileBlob(r.fileId);
        window.SW.data.resources = window.SW.data.resources.filter((x) => x.id !== r.id);
        window.SW.save(); renderMyUploads(mount);
      }, 'Delete Forever');
    });
    void uid;
  }

  function renderCommunity(mount) {
    const esc = window.SW.esc;
    const o = window.SW_Owner;
    const st = o.store;
    const uid = getCurrentUserId();
    const publishedAnn = (st.announcements || []).filter((a) => a.status === 'published');
    const votes = st.featureVotes || [];
    const myTickets = (st.feedback || []).filter((f) => f.senderId === uid);

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Feedback, Roadmap &amp; Notices</h2><p>Share bug reports, vote on upcoming features, and read published announcements.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" id="cmSugBtn">+ Suggest Feature</button><button type="button" class="btn btn-primary btn-sm" id="cmFbBtn">+ Submit Feedback</button></div>' +
      '</div>' +

      (publishedAnn.length ? '<div class="card" style="margin-bottom:18px;"><div class="card-head"><h3>Published Announcements</h3></div><div class="item-list">' + publishedAnn.map((a) => '<div class="item-row"><div class="item-row-main"><strong>' + esc(a.title) + '</strong><span>' + esc(a.body) + '</span></div><span class="badge">' + esc(a.priority) + '</span></div>').join('') + '</div></div>' : '') +

      '<div class="grid-2">' +
        '<div class="card"><div class="card-head"><h3>Feature Voting &amp; Roadmap</h3></div>' +
          (votes.length ? '<div class="item-list">' + votes.map((v) => {
            const voted = (v.voters || []).includes(uid);
            return '<div class="item-row"><div class="item-row-main"><strong>' + esc(v.title) + '</strong><span>' + esc(v.description || '') + ' • ' + esc(v.status) + '</span></div><button type="button" class="btn ' + (voted ? 'btn-primary' : 'btn-outline') + ' btn-sm" data-vote-id="' + esc(v.id) + '" ' + (voted ? 'disabled' : '') + '>▲ ' + (v.votes || 0) + '</button></div>';
          }).join('') + '</div>' : '<p class="field-hint">No feature suggestions yet — suggest the first one!</p>') +
        '</div>' +
        '<div class="card"><div class="card-head"><h3>My Support Tickets (' + myTickets.length + ')</h3></div>' +
          (myTickets.length ? '<div class="item-list">' + myTickets.map((t) => '<div class="item-row" style="flex-direction:column;align-items:stretch;"><div style="display:flex;justify-content:space-between;"><strong>' + esc(t.ticketId) + ' — ' + esc(t.subject) + '</strong><span class="badge">' + esc(t.status) + '</span></div><span class="field-hint">' + esc(t.description) + '</span>' + ((t.replies || []).length ? '<div style="margin-top:6px;padding:6px 10px;border-radius:6px;background:var(--bg-surface);font-size:12.5px;"><strong>Owner reply:</strong> ' + esc(t.replies[t.replies.length - 1].text) + '</div>' : '') + '</div>').join('') + '</div>' : '<p class="field-hint">No tickets submitted yet.</p>') +
        '</div>' +
      '</div>';

    mount.querySelector('#cmFbBtn').onclick = () => {
      window.SW.openModal('Submit Feedback / Bug Report',
        '<form id="fbSubForm" class="form-grid">' +
          '<div class="field"><label>Category</label><select id="fbCat" class="select"><option>Bug Report</option><option>Feature Request</option><option>Application Problem</option><option>Resource Complaint</option><option>Design Suggestion</option><option>General Feedback</option></select></div>' +
          '<div class="field"><label>Subject *</label><input id="fbSubj" class="input" required></div>' +
          '<div class="field col-span-full"><label>Description *</label><textarea id="fbDesc" class="textarea" rows="4" required></textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="fbCancel">Cancel</button><button type="submit" class="btn btn-primary">Submit Ticket</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#fbCancel').onclick = close;
          root.querySelector('#fbSubForm').onsubmit = (e) => {
            e.preventDefault();
            const tid = 'SW-' + String(Math.floor(1000 + Math.random() * 9000));
            st.feedback.unshift({ id: window.SW.uid('fb'), ticketId: tid, senderId: uid, senderName: window.SW.data.profile.name || 'Student', category: root.querySelector('#fbCat').value, subject: o.sanitizeText(root.querySelector('#fbSubj').value), description: o.sanitizeText(root.querySelector('#fbDesc').value), priority: 'normal', status: 'Open', replies: [], ts: new Date().toISOString() });
            o.saveStore(); o.pushOwnerNotif('New Feedback ' + tid, root.querySelector('#fbSubj').value, 'important', 'feedback');
            window.SW_Sync && window.SW_Sync.submitFeedbackCloud({ ticketId: tid, category: root.querySelector('#fbCat').value, subject: o.sanitizeText(root.querySelector('#fbSubj').value), description: o.sanitizeText(root.querySelector('#fbDesc').value), priority: 'normal', status: 'Open' });
            window.SW.toast('Ticket ' + tid + ' submitted!', 'ok'); close(); renderCommunity(mount);
          };
        }});
    };
    mount.querySelector('#cmSugBtn').onclick = () => {
      window.SW.openModal('Suggest a Feature',
        '<form id="sgForm" class="form-grid">' +
          '<div class="field col-span-full"><label>Feature Title *</label><input id="sgTitle" class="input" required></div>' +
          '<div class="field col-span-full"><label>Description</label><textarea id="sgDesc" class="textarea" rows="3"></textarea></div>' +
          '<div class="modal-footer col-span-full" style="margin:0;padding-top:12px;"><button type="button" class="btn btn-outline" id="sgCancel">Cancel</button><button type="submit" class="btn btn-primary">Submit Suggestion</button></div>' +
        '</form>',
        { onMount: (root, close) => {
          root.querySelector('#sgCancel').onclick = close;
          root.querySelector('#sgForm').onsubmit = (e) => {
            e.preventDefault();
            st.featureVotes.unshift({ id: window.SW.uid('fv'), title: o.sanitizeText(root.querySelector('#sgTitle').value), description: o.sanitizeText(root.querySelector('#sgDesc').value), status: 'Submitted', votes: 1, voters: [uid], createdAt: new Date().toISOString() });
            o.saveStore(); close(); renderCommunity(mount);
          };
        }});
    };
    mount.querySelectorAll('[data-vote-id]').forEach((b) => b.onclick = () => {
      const v = st.featureVotes.find((x) => x.id === b.getAttribute('data-vote-id'));
      if (!v) return;
      v.voters = v.voters || [];
      if (v.voters.includes(uid)) return; // Prevent duplicate vote
      v.voters.push(uid); v.votes = (v.votes || 0) + 1; o.saveStore(); renderCommunity(mount);
    });
  }

  window.SW_StudentExtras = {
    getCurrentUserId: getCurrentUserId,
    isOwnFile: isOwnFile,
    renderMyUploads: renderMyUploads,
    renderCommunity: renderCommunity
  };
})();
