/* ============================================================
   SEMESTER WALLET 2.0 — SUPABASE CLOUD CLIENT & REALTIME
   Browser-compatible wrapper using @supabase/supabase-js v2 UMD.
   Enforces:
   - Dual owner verification: verified email thaneesh1910@gmail.com
     AND server-side app_owner UUID match via RPC public.is_owner().
   - Fails closed: if Supabase is unconfigured or unreachable,
     owner access is strictly DENIED.
   - Persistent auth session with auto-refresh across browser restarts.
   - Realtime sync of published website settings, features & announcements.
   ============================================================ */

(function () {
  'use strict';

  const AUTHORIZED_OWNER_EMAIL = 'thaneesh1910@gmail.com';
  let client = null;
  let realtimeChannel = null;
  let currentUser = null;
  let ownerVerified = false;
  let initialized = false;

  function getConfig() {
    const c = window.SW_SUPABASE_CONFIG || {};
    return {
      url: String(c.url || '').trim().replace(/\/$/, ''),
      key: String(c.publishableKey || '').trim(),
      bucket: String(c.storageBucket || 'academic-files').trim(),
      aiEndpointUrl: String(c.aiEndpointUrl || '').trim(),
      redirectUrl: String(c.redirectUrl || '').trim()
    };
  }

  function isConfigured() {
    const c = getConfig();
    return Boolean(c.url && c.key && window.supabase && typeof window.supabase.createClient === 'function');
  }

  function getRedirectUrl() {
    const c = getConfig();
    if (c.redirectUrl) return c.redirectUrl;
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return window.location.origin + window.location.pathname;
    }
    return undefined;
  }

  async function verifyOwnerServerSide(user) {
    ownerVerified = false;
    if (!client || !user) return false;

    const email = String(user.email || '').trim().toLowerCase();
    const isVerifiedEmail = Boolean(user.email_confirmed_at || user.confirmed_at);

    // Requirement 1: MUST match exact verified email first
    if (!isVerifiedEmail || email !== AUTHORIZED_OWNER_EMAIL) {
      return false;
    }

    // Requirement 2: MUST ALSO match server-side authorized UUID in public.app_owner
    try {
      const { data, error } = await client.rpc('is_owner');
      if (error) {
        ownerVerified = false;
        return false;
      }
      ownerVerified = data === true;
      return ownerVerified;
    } catch (_) {
      ownerVerified = false;
      return false;
    }
  }

  async function pullPublishedWebsiteState() {
    if (!client || !window.SW_Owner) return;
    try {
      const { data: ws } = await client
        .from('website_settings')
        .select('version, published_json, maintenance_json, updated_at')
        .eq('id', 1)
        .maybeSingle();

      if (ws && ws.published_json) {
        const st = window.SW_Owner.store;
        if (ws.published_json.content) {
          st.published.content = Object.assign({}, window.SW_Owner.DEFAULT_CONTENT, ws.published_json.content);
        }
        if (Array.isArray(ws.published_json.sections)) {
          st.published.sections = ws.published_json.sections;
        }
        if (Array.isArray(ws.published_json.customPages)) {
          st.published.customPages = ws.published_json.customPages;
        }
        if (ws.maintenance_json) {
          st.maintenance = Object.assign(st.maintenance, ws.maintenance_json);
        }
        if (ws.version) st.version = ws.version;
        window.SW_Owner.saveStore();
      }

      const { data: feats } = await client.from('feature_settings').select('*');
      if (Array.isArray(feats) && feats.length) {
        window.SW_Owner.store.published.features = feats.map((f) => ({
          key: f.feature_key,
          name: f.display_name,
          nav: f.nav_route,
          status: f.status,
          desc: f.description || '',
          message: f.maintenance_message || '',
          schedule: f.schedule_note || '',
          hidden: Boolean(f.hidden_from_nav),
          order: f.sort_order || 0
        }));
        window.SW_Owner.saveStore();
      }

      const { data: anns } = await client
        .from('announcements')
        .select('*')
        .eq('status', 'published')
        .order('created_at', { ascending: false });
      if (Array.isArray(anns)) {
        window.SW_Owner.store.announcements = anns.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          link: a.link || '',
          priority: a.priority || 'normal',
          pinned: Boolean(a.pinned),
          showBanner: Boolean(a.show_banner),
          expiresAt: a.expires_at ? a.expires_at.slice(0, 10) : '',
          status: a.status,
          createdAt: a.created_at
        }));
        window.SW_Owner.saveStore();
      }

      window.SW_Owner.applyPublishedConfigToApp();
    } catch (_) {
      /* Safe fail: never expose admin access on network error */
    }
  }

  function startRealtimeSync() {
    if (!client || realtimeChannel) return;
    try {
      realtimeChannel = client
        .channel('sw_public_updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'website_settings' }, () => pullPublishedWebsiteState())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'feature_settings' }, () => pullPublishedWebsiteState())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => pullPublishedWebsiteState())
        .subscribe();
    } catch (_) { /* ignore */ }
  }

  async function publishWebsiteStateToCloud(version, publishedObj, maintenanceObj, summary, changes) {
    if (!client || !ownerVerified) {
      return { ok: false, error: 'Verified owner backend session required to publish changes.' };
    }
    try {
      const { error: wsErr } = await client.from('website_settings').upsert({
        id: 1,
        version: version,
        published_json: {
          content: publishedObj.content,
          sections: publishedObj.sections,
          customPages: publishedObj.customPages || []
        },
        maintenance_json: maintenanceObj || {},
        updated_at: new Date().toISOString(),
        updated_by: currentUser ? currentUser.id : null
      });
      if (wsErr) return { ok: false, error: wsErr.message };

      // Sync feature_settings table
      const featRows = (publishedObj.features || []).map((f, idx) => ({
        feature_key: f.key,
        display_name: f.name,
        nav_route: f.nav || '',
        status: f.status,
        description: f.desc || '',
        maintenance_message: f.message || '',
        schedule_note: f.schedule || '',
        hidden_from_nav: Boolean(f.hidden),
        sort_order: f.order || idx + 1,
        updated_at: new Date().toISOString()
      }));
      if (featRows.length) {
        await client.from('feature_settings').upsert(featRows, { onConflict: 'feature_key' });
      }

      // Save Time Machine version snapshot
      await client.from('website_versions').insert({
        version: version,
        summary: summary || ('Published v' + version),
        changes_json: changes || [],
        snapshot_json: publishedObj,
        created_by: currentUser ? currentUser.id : null
      });

      // Immutable server audit log
      await client.from('administrative_logs').insert({
        actor_id: currentUser ? currentUser.id : null,
        action_type: 'Published Changes',
        section: 'Website Config v' + version,
        prev_val: 'v' + Math.max(1, version - 1),
        next_val: summary || ('v' + version),
        result: 'Success'
      });

      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || 'Cloud publish failed.' };
    }
  }

  async function logAdminActionCloud(actionType, section, prevVal, nextVal, result) {
    if (!client || !ownerVerified || !currentUser) return;
    try {
      await client.from('administrative_logs').insert({
        actor_id: currentUser.id,
        action_type: actionType,
        section: section,
        prev_val: String(prevVal || '').slice(0, 260),
        next_val: String(nextVal || '').slice(0, 260),
        result: result || 'Success'
      });
    } catch (_) { /* ignore */ }
  }

  /* ---- Cloud File Storage (Strict {user_id}/{resource_id}/{filename}) ---- */
  async function uploadAcademicFile(file, resourceId) {
    if (!client || !currentUser || !file) return { ok: false, error: 'Not signed in to cloud backend.' };
    const bucket = getConfig().bucket;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = currentUser.id + '/' + resourceId + '/' + safeName;
    const { error } = await client.storage.from(bucket).upload(path, file, { upsert: false });
    if (error) return { ok: false, error: error.message };
    return { ok: true, path: path };
  }

  async function deleteOwnCloudFile(storagePath) {
    if (!client || !currentUser || !storagePath) return { ok: false };
    // Strict client guard + reinforced by Supabase Storage RLS policy
    if (!storagePath.startsWith(currentUser.id + '/')) {
      return { ok: false, error: 'Strict ownership: cannot delete another user\'s file.' };
    }
    const { error } = await client.storage.from(getConfig().bucket).remove([storagePath]);
    return { ok: !error, error: error ? error.message : '' };
  }

  async function getSignedDownloadUrl(storagePath, expiresSeconds) {
    if (!client || !storagePath) return { ok: false, error: 'Cloud storage not available.' };
    const { data, error } = await client.storage
      .from(getConfig().bucket)
      .createSignedUrl(storagePath, expiresSeconds || 120);
    if (error || !data || !data.signedUrl) {
      return { ok: false, error: error ? error.message : 'Access denied or file not found.' };
    }
    return { ok: true, url: data.signedUrl };
  }

  /* ---- Auth Flows ---- */
  async function syncProfileFromUser(user) {
    if (!user) return;
    const displayName = (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) ||
      (user.email ? user.email.split('@')[0] : 'Student');
    window.SW.data.profile.userId = user.id;
    window.SW.data.profile.email = user.email || '';
    if (!window.SW.data.profile.name || window.SW.data.profile.name === 'Scholar') {
      window.SW.data.profile.name = displayName;
    }
    window.SW.data.profile.mode = 'cloud';
    window.SW.save();

    if (client) {
      try {
        const { data: prof } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (prof) {
          if (prof.display_name) window.SW.data.profile.name = prof.display_name;
          if (prof.university) window.SW.data.profile.university = prof.university;
          if (prof.college) window.SW.data.profile.college = prof.college;
          if (prof.degree) window.SW.data.profile.degree = prof.degree;
          if (prof.branch) window.SW.data.profile.branch = prof.branch;
          if (prof.current_semester) window.SW.data.profile.currentSemester = prof.current_semester;
          if (prof.regulation) window.SW.data.profile.regulation = prof.regulation;
          if (prof.university && prof.college) window.SW.data.profile.onboarded = true;
          window.SW.save();
        }
      } catch (_) { /* ignore */ }
    }
  }

  async function init() {
    if (initialized) return;
    initialized = true;
    const cfg = getConfig();
    if (cfg.aiEndpointUrl) {
      window.SW.data.cloudConfig = window.SW.data.cloudConfig || {};
      window.SW.data.cloudConfig.aiEndpointUrl = cfg.aiEndpointUrl;
    }
    if (!isConfigured()) {
      ownerVerified = false;
      return;
    }
    try {
      client = window.supabase.createClient(cfg.url, cfg.key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });

      const { data: sessData } = await client.auth.getSession();
      currentUser = sessData && sessData.session ? sessData.session.user : null;

      if (currentUser) {
        await syncProfileFromUser(currentUser);
        await verifyOwnerServerSide(currentUser);
        window.SW_Auth && window.SW_Auth.syncCloudSession && window.SW_Auth.syncCloudSession(currentUser);
        if (window.SW_Sync) {
          await window.SW_Sync.pullStudentData();
          if (ownerVerified) await window.SW_Sync.pullOwnerData();
        }
      }

      await pullPublishedWebsiteState();
      startRealtimeSync();

      client.auth.onAuthStateChange(async (event, session) => {
        currentUser = session ? session.user : null;
        if (event === 'PASSWORD_RECOVERY') {
          window.SW_Nav && window.SW_Nav.go('reset_password', false);
          return;
        }
        if (currentUser) {
          await syncProfileFromUser(currentUser);
          await verifyOwnerServerSide(currentUser);
          window.SW_Auth && window.SW_Auth.syncCloudSession && window.SW_Auth.syncCloudSession(currentUser);
        } else {
          ownerVerified = false;
        }
        window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
        window.SW_Nav && window.SW_Nav.updateBadges();
      });
    } catch (_) {
      client = null;
      ownerVerified = false;
    }
  }

  async function signUp(email, password, fullName) {
    if (!client) return { ok: false, error: 'Supabase backend is not configured.' };
    const { data, error } = await client.auth.signUp({
      email: email,
      password: password,
      options: {
        data: { full_name: fullName }, // Role is ALWAYS locked to STUDENT in database trigger
        emailRedirectTo: getRedirectUrl()
      }
    });
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      needsVerification: Boolean(data.user && !data.session),
      user: data.user
    };
  }

  async function signInWithPassword(email, password) {
    if (!client) return { ok: false, error: 'Supabase backend is not configured.' };
    const { data, error } = await client.auth.signInWithPassword({ email: email, password: password });
    if (error) return { ok: false, error: error.message };
    currentUser = data.user;
    await syncProfileFromUser(currentUser);
    await verifyOwnerServerSide(currentUser);
    window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
    return { ok: true, user: data.user, isOwner: ownerVerified };
  }

  async function signInWithGoogle() {
    if (!client) return { ok: false, error: 'Supabase backend is not configured yet. Follow SUPABASE_SETUP.md.' };
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: getRedirectUrl() }
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function sendPasswordReset(email) {
    if (!client) return { ok: false, error: 'Supabase backend is not configured.' };
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: getRedirectUrl() });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function updatePassword(newPassword) {
    if (!client) return { ok: false, error: 'Supabase backend is not configured.' };
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function signOut() {
    ownerVerified = false;
    currentUser = null;
    if (client) {
      try { await client.auth.signOut(); } catch (_) { /* ignore */ }
    }
    window.SW_Owner && window.SW_Owner.applyPublishedConfigToApp();
  }

  async function moderateResourceVisibility(resourceId, hidden, reason) {
    if (!client || !ownerVerified) return { ok: false, error: 'Verified owner session required.' };
    const { error } = await client.rpc('moderate_resource_visibility', {
      p_resource_id: resourceId,
      p_hidden: Boolean(hidden),
      p_reason: String(reason || '')
    });
    return { ok: !error, error: error ? error.message : '' };
  }

  window.SW_Cloud = {
    init: init,
    isConfigured: isConfigured,
    getClient: () => client,
    getUser: () => currentUser,
    isVerifiedOwner: () => ownerVerified === true,
    verifyOwnerServerSide: () => verifyOwnerServerSide(currentUser),
    signUp: signUp,
    signInWithPassword: signInWithPassword,
    signInWithGoogle: signInWithGoogle,
    sendPasswordReset: sendPasswordReset,
    updatePassword: updatePassword,
    signOut: signOut,
    pullPublishedWebsiteState: pullPublishedWebsiteState,
    publishWebsiteStateToCloud: publishWebsiteStateToCloud,
    logAdminActionCloud: logAdminActionCloud,
    uploadAcademicFile: uploadAcademicFile,
    deleteOwnCloudFile: deleteOwnCloudFile,
    getSignedDownloadUrl: getSignedDownloadUrl,
    moderateResourceVisibility: moderateResourceVisibility
  };
})();
