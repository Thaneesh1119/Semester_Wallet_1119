/* ============================================================
   SEMESTER WALLET 2.0 — SEMESTER AI ASSISTANT
   Securely invokes the Supabase Edge Function (ai-proxy) using
   the authenticated user's JWT. NEVER exposes GEMINI_API_KEY in
   frontend code and NEVER fabricates fake replies when disconnected.
   Supports academic modes, image/PDF attachment reading, Regenerate,
   persistent cloud history sync, English dictation & read-aloud.
   ============================================================ */

(function () {
  'use strict';

  const AI_MODES = [
    ['general', 'General Doubt'],
    ['math', 'Math Step-by-Step'],
    ['code', 'Line-by-Line Code'],
    ['quiz', 'Generate Quiz'],
    ['flashcards', 'Flashcards'],
    ['viva', 'Viva Prep'],
    ['plan', 'Revision Plan'],
    ['evaluate', 'Evaluate Answer']
  ];

  let activeChatId = null;
  let drawerOpen = false;
  let activeMode = 'general';
  let pendingAttachment = null; // { name, mimeType, dataBase64 }
  let isSending = false;

  function ensureChat() {
    const chats = window.SW.data.aiChats || [];
    if (!activeChatId || !chats.some((c) => c.id === activeChatId)) {
      if (chats.length) activeChatId = chats[0].id;
      else {
        const c = { id: window.SW.uid('chat'), title: 'New Study Session', messages: [], updatedAt: new Date().toISOString() };
        window.SW.data.aiChats.unshift(c);
        activeChatId = c.id;
        window.SW.save();
      }
    }
    return window.SW.data.aiChats.find((c) => c.id === activeChatId);
  }

  function getEndpoint() {
    const cfgUrl = (window.SW_SUPABASE_CONFIG && window.SW_SUPABASE_CONFIG.aiEndpointUrl) || '';
    const dataUrl = (window.SW.data.cloudConfig && window.SW.data.cloudConfig.aiEndpointUrl) || '';
    return String(cfgUrl || dataUrl || '').trim();
  }

  async function getAuthHeader() {
    const sb = window.SW_Cloud && window.SW_Cloud.getClient();
    if (!sb) return {};
    try {
      const { data } = await sb.auth.getSession();
      const token = data && data.session && data.session.access_token;
      return token ? { 'Authorization': 'Bearer ' + token } : {};
    } catch (_) {
      return {};
    }
  }

  async function sendPrompt(promptText, onUpdate, skipUserPush) {
    if (isSending) return;
    const chat = ensureChat();
    const text = String(promptText || '').trim();
    if (!text && !skipUserPush) return;

    const attachmentToSend = pendingAttachment;
    pendingAttachment = null;

    if (!skipUserPush) {
      const label = attachmentToSend ? '[Attachment: ' + attachmentToSend.name + ']\n' + text : text;
      chat.messages.push({ role: 'user', text: label, ts: new Date().toISOString() });
      if (chat.title === 'New Study Session') chat.title = text.slice(0, 34);
      chat.updatedAt = new Date().toISOString();
      window.SW.save();
      if (window.SW_Sync) {
        const cloudId = await window.SW_Sync.saveAiMessageCloud(chat.id, chat.title, 'user', label);
        if (cloudId && cloudId !== chat.id) { chat.id = cloudId; activeChatId = cloudId; }
      }
    }

    const endpoint = getEndpoint();
    if (!endpoint) {
      chat.messages.push({
        role: 'assistant',
        text: 'Semester AI is currently disconnected because the backend Gemini proxy Edge Function URL is not configured yet in js/supabase-config.js (aiEndpointUrl).\n\nNo fake answers are generated offline. See SUPABASE_SETUP.md to deploy supabase/functions/ai-proxy with GEMINI_API_KEY stored strictly as a server secret.',
        ts: new Date().toISOString()
      });
      window.SW.save();
      onUpdate();
      return;
    }

    isSending = true;
    onUpdate();
    try {
      const authHeaders = await getAuthHeader();
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
        body: JSON.stringify({
          mode: activeMode,
          messages: chat.messages.slice(-12),
          attachment: attachmentToSend ? { mimeType: attachmentToSend.mimeType, dataBase64: attachmentToSend.dataBase64 } : null,
          context: {
            degree: window.SW.data.profile.degree,
            branch: window.SW.data.profile.branch,
            semester: window.SW.data.profile.currentSemester
          }
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || ('AI backend returned HTTP ' + resp.status));
      }
      const replyText = String(data.reply || data.text || 'Empty response received.');
      chat.messages.push({ role: 'assistant', text: replyText, ts: new Date().toISOString() });
      if (window.SW_Sync) {
        await window.SW_Sync.saveAiMessageCloud(chat.id, chat.title, 'assistant', replyText);
      }
    } catch (err) {
      chat.messages.push({
        role: 'assistant',
        text: 'Could not reach Semester AI: ' + (err.message || 'Network or quota error. Please retry shortly.'),
        ts: new Date().toISOString()
      });
    } finally {
      isSending = false;
    }
    chat.updatedAt = new Date().toISOString();
    window.SW.save();
    onUpdate();
  }

  function readAttachmentFile(file) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      window.SW.toast('Please attach an image or PDF smaller than 4 MB.', 'warn');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      pendingAttachment = { name: file.name, mimeType: file.type || 'application/octet-stream', dataBase64: base64 };
      window.SW.toast('Attached for AI analysis: ' + file.name, 'ok');
    };
    reader.readAsDataURL(file);
  }

  function speakEnglish(text) {
    if (!('speechSynthesis' in window)) {
      window.SW.toast('Voice read-aloud is not supported in this browser.', 'warn');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    window.speechSynthesis.speak(utter);
  }

  function startDictation(targetInput) {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) {
      window.SW.toast('Microphone dictation is not supported in this browser.', 'warn');
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      const spoken = e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '';
      if (spoken && targetInput) targetInput.value = (targetInput.value ? targetInput.value + ' ' : '') + spoken;
    };
    rec.onerror = () => window.SW.toast('Voice capture failed or permission denied.', 'warn');
    rec.start();
    window.SW.toast('Listening (English)...', 'ok');
  }

  function renderDrawer() {
    const drawer = document.getElementById('aiDrawer');
    if (!drawer) return;
    drawer.hidden = !drawerOpen;
    if (!drawerOpen) return;
    const esc = window.SW.esc;
    const chat = ensureChat();
    const connected = Boolean(getEndpoint());

    drawer.innerHTML =
      '<div style="padding:13px 16px;background:var(--burgundy-dark);color:var(--ivory);display:flex;justify-content:space-between;align-items:center;">' +
        '<div><strong style="font-family:var(--font-serif);font-size:16px;">Semester AI</strong><div style="font-size:11px;color:var(--champagne);">' + (connected ? 'Connected (Edge Proxy)' : 'Disconnected — Setup Required') + '</div></div>' +
        '<div style="display:flex;gap:6px;"><button type="button" class="btn btn-outline-light btn-sm" style="padding:4px 9px;font-size:11.5px;" data-nav="ai" id="aiExpandBtn">Full</button><button type="button" class="icon-btn" style="color:var(--ivory);border-color:rgba(255,240,220,0.3);width:30px;height:30px;" id="aiCloseDrawer">×</button></div>' +
      '</div>' +
      '<div class="ai-messages" id="aiDrawerMsgs">' +
        (chat.messages.length
          ? chat.messages.map((m) => '<div class="ai-msg ' + m.role + '">' + esc(m.text) + '</div>').join('')
          : '<div class="ai-msg assistant">Ask academic questions, math steps, or code explanations. Live AI activates once your secure Edge Function URL is set in js/supabase-config.js.</div>') +
        (isSending ? '<div class="ai-msg assistant" style="opacity:0.7;">Thinking...</div>' : '') +
      '</div>' +
      '<form id="aiDrawerForm" style="padding:10px;border-top:1px solid var(--border-color);display:flex;gap:6px;">' +
        '<input id="aiDrawerIn" class="input" placeholder="Ask Semester AI..." style="padding:8px 11px;">' +
        '<button type="submit" class="btn btn-primary btn-sm" ' + (isSending ? 'disabled' : '') + '>Send</button>' +
      '</form>';

    const msgs = drawer.querySelector('#aiDrawerMsgs');
    msgs.scrollTop = msgs.scrollHeight;
    drawer.querySelector('#aiCloseDrawer').onclick = () => { drawerOpen = false; drawer.hidden = true; };
    drawer.querySelector('#aiExpandBtn').onclick = () => { drawerOpen = false; drawer.hidden = true; };
    drawer.querySelector('#aiDrawerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = drawer.querySelector('#aiDrawerIn');
      const v = inp.value; inp.value = '';
      sendPrompt(v, renderDrawer);
    });
  }

  function renderPage(mount) {
    const esc = window.SW.esc;
    const chat = ensureChat();
    const chats = window.SW.data.aiChats || [];
    const connected = Boolean(getEndpoint());

    mount.innerHTML =
      '<div class="page-header">' +
        '<div><h2>Semester AI Assistant</h2><p>Academic Q&amp;A, math steps, line-by-line code, quizzes, flashcards, viva prep, PDF/image analysis &amp; English voice.</p></div>' +
        '<span class="badge ' + (connected ? 'badge-ok' : 'badge-warn') + '">' + (connected ? 'Edge Proxy Configured' : 'Disconnected — Deploy ai-proxy') + '</span>' +
      '</div>' +
      '<div class="ai-layout">' +
        '<aside class="card" style="display:flex;flex-direction:column;gap:10px;">' +
          '<button type="button" class="btn btn-primary btn-sm" id="aiNewChatBtn">+ New Chat</button>' +
          '<input id="aiSearchChat" class="input" placeholder="Search chats..." style="padding:8px 10px;">' +
          '<div class="item-list" style="overflow-y:auto;max-height:420px;">' +
            chats.map((c) =>
              '<div class="item-row" style="padding:8px 10px;cursor:pointer;' + (c.id === activeChatId ? 'border-color:var(--burgundy);' : '') + '" data-sel-chat="' + esc(c.id) + '">' +
                '<div class="item-row-main"><strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(c.title) + '</strong><span>' + c.messages.length + ' msgs</span></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" style="color:var(--crimson);padding:2px 6px;" data-del-chat="' + esc(c.id) + '">×</button>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</aside>' +
        '<div class="card" style="display:flex;flex-direction:column;height:580px;padding:0;overflow:hidden;">' +
          '<div style="padding:12px 16px;border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<strong style="font-family:var(--font-serif);">' + esc(chat.title) + '</strong>' +
              '<select id="aiModeSel" class="select" style="width:auto;padding:5px 10px;font-size:12.5px;">' +
                AI_MODES.map(([k, lbl]) => '<option value="' + k + '" ' + (activeMode === k ? 'selected' : '') + '>' + lbl + '</option>').join('') +
              '</select>' +
            '</div>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="btn btn-outline btn-sm" id="aiRegenBtn">Regenerate</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="aiRenChatBtn">Rename</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="aiExpChatBtn">Export</button>' +
            '</div>' +
          '</div>' +
          '<div class="ai-messages" id="aiPageMsgs">' +
            (chat.messages.length
              ? chat.messages.map((m, idx) =>
                  '<div class="ai-msg ' + m.role + '">' + esc(m.text) +
                  (m.role === 'assistant' ? '<div style="margin-top:8px;display:flex;gap:8px;"><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11.5px;" data-copy-msg="' + idx + '">Copy</button><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11.5px;" data-speak-msg="' + idx + '">Read Aloud</button></div>' : '') +
                  '</div>'
                ).join('')
              : '<div class="empty-state" style="margin:auto;"><h4>Start a study conversation</h4><p>Pick a mode above (Math, Code, Quiz, Viva, Revision Plan, or Answer Evaluation). Attach an image/PDF of notes or type your question below.</p></div>') +
            (isSending ? '<div class="ai-msg assistant" style="opacity:0.7;">Thinking...</div>' : '') +
          '</div>' +
          '<form id="aiPageForm" style="padding:12px;border-top:1px solid var(--border-color);display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
            '<label class="icon-btn" title="Attach image or PDF (max 4 MB)" style="cursor:pointer;"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg><input type="file" id="aiAttachIn" accept="image/*,application/pdf,.txt,.md,.py,.js,.c,.cpp,.java" hidden></label>' +
            '<button type="button" class="icon-btn" id="aiVoiceBtn" title="Voice dictation (English)"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8"/></svg></button>' +
            '<input id="aiPageInput" class="input" style="flex:1;min-width:180px;" placeholder="Ask anything academic..." autocomplete="off">' +
            '<button type="submit" class="btn btn-primary btn-sm" ' + (isSending ? 'disabled' : '') + '>Send</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    const msgs = mount.querySelector('#aiPageMsgs');
    msgs.scrollTop = msgs.scrollHeight;

    mount.querySelector('#aiModeSel').onchange = (e) => { activeMode = e.target.value; };
    mount.querySelector('#aiSearchChat')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      mount.querySelectorAll('[data-sel-chat]').forEach((row) => {
        row.hidden = Boolean(q && !row.textContent.toLowerCase().includes(q));
      });
    });
    mount.querySelector('#aiNewChatBtn').onclick = () => {
      const nc = { id: window.SW.uid('chat'), title: 'New Study Session', messages: [], updatedAt: new Date().toISOString() };
      window.SW.data.aiChats.unshift(nc); activeChatId = nc.id; window.SW.save(); renderPage(mount);
    };
    mount.querySelector('#aiRegenBtn').onclick = () => {
      if (!chat.messages.length) return;
      if (chat.messages[chat.messages.length - 1].role === 'assistant') chat.messages.pop();
      sendPrompt('', () => renderPage(mount), true);
    };
    mount.querySelectorAll('[data-sel-chat]').forEach((el) => el.onclick = (e) => {
      if (e.target.closest('[data-del-chat]')) return;
      activeChatId = el.getAttribute('data-sel-chat'); renderPage(mount);
    });
    mount.querySelectorAll('[data-del-chat]').forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const id = b.getAttribute('data-del-chat');
      window.SW.data.aiChats = window.SW.data.aiChats.filter((x) => x.id !== id);
      if (activeChatId === id) activeChatId = null;
      window.SW.save(); renderPage(mount);
    });
    mount.querySelector('#aiRenChatBtn').onclick = () => {
      const t = window.prompt('Rename conversation:', chat.title);
      if (t && t.trim()) { chat.title = t.trim(); window.SW.save(); renderPage(mount); }
    };
    mount.querySelector('#aiExpChatBtn').onclick = () => {
      const md = chat.messages.map((m) => '### ' + m.role.toUpperCase() + '\n' + m.text).join('\n\n');
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = (chat.title || 'chat') + '.md'; a.click(); URL.revokeObjectURL(url);
    };
    mount.querySelector('#aiAttachIn').addEventListener('change', (e) => readAttachmentFile(e.target.files && e.target.files[0]));
    mount.querySelector('#aiVoiceBtn').onclick = () => startDictation(mount.querySelector('#aiPageInput'));
    mount.querySelectorAll('[data-copy-msg]').forEach((b) => b.onclick = () => {
      const m = chat.messages[Number(b.getAttribute('data-copy-msg'))];
      if (m && navigator.clipboard) { navigator.clipboard.writeText(m.text); window.SW.toast('Response copied.', 'ok'); }
    });
    mount.querySelectorAll('[data-speak-msg]').forEach((b) => b.onclick = () => {
      const m = chat.messages[Number(b.getAttribute('data-speak-msg'))];
      if (m) speakEnglish(m.text);
    });
    mount.querySelector('#aiPageForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = mount.querySelector('#aiPageInput');
      const val = inp.value; inp.value = '';
      sendPrompt(val, () => renderPage(mount));
    });
  }

  function init() {
    const fab = document.getElementById('aiFab');
    if (fab) {
      fab.addEventListener('click', () => {
        drawerOpen = !drawerOpen;
        renderDrawer();
      });
    }
  }

  window.SW_AI = { init: init, renderPage: renderPage };
})();
