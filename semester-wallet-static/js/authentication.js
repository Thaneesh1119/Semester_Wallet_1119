/* ============================================================
   SEMESTER WALLET 2.0 — AUTHENTICATION & STUDENT ONBOARDING
   Salted password hashing, password visibility toggles,
   Remember Me persistent session, Shared-Device mode,
   account recovery, offline personal profile, and onboarding.
   ============================================================ */

(function () {
  'use strict';

  function getAccounts() {
    return window.SW.safeGet(window.SW.config.accountsKey, []);
  }

  function saveAccounts(list) {
    window.SW.safeSet(window.SW.config.accountsKey, list);
  }

  function getSession() {
    try {
      const rawSession = sessionStorage.getItem(window.SW.config.sessionKey);
      if (rawSession) return JSON.parse(rawSession);
    } catch (_) { /* ignore */ }
    const persistent = window.SW.safeGet(window.SW.config.sessionKey, null);
    if (!persistent) return null;
    if (persistent.expiresAt && new Date(persistent.expiresAt) < new Date()) {
      localStorage.removeItem(window.SW.config.sessionKey);
      return null;
    }
    return persistent;
  }

  function setSession(sessionObj, remember) {
    const sess = Object.assign({
      id: window.SW.uid('sess'),
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() // 90-day renewable
    }, sessionObj);

    try { sessionStorage.setItem(window.SW.config.sessionKey, JSON.stringify(sess)); } catch (_) { /* ignore */ }

    if (remember && !window.SW.prefs.sharedDeviceMode) {
      window.SW.safeSet(window.SW.config.sessionKey, sess);
    } else {
      try { localStorage.removeItem(window.SW.config.sessionKey); } catch (_) { /* ignore */ }
    }

    window.SW.data.sessionsLog.unshift({
      id: sess.id,
      label: (sess.mode === 'offline' ? 'Offline Profile' : sess.email) + (remember ? ' (Persistent)' : ' (This Session)'),
      createdAt: sess.createdAt,
      active: true
    });
    window.SW.data.sessionsLog = window.SW.data.sessionsLog.slice(0, 12);
    window.SW.save();
  }

  function clearSession() {
    try { sessionStorage.removeItem(window.SW.config.sessionKey); } catch (_) { /* ignore */ }
    try { localStorage.removeItem(window.SW.config.sessionKey); } catch (_) { /* ignore */ }
    window.SW.data.sessionsLog.forEach((s) => { s.active = false; });
    window.SW.save();
  }

  function hasActiveSession() {
    return !!getSession();
  }

  function renewSession() {
    const s = getSession();
    if (!s) return;
    s.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    if (localStorage.getItem(window.SW.config.sessionKey)) {
      window.SW.safeSet(window.SW.config.sessionKey, s);
    }
  }

  function evaluateStrength(pw) {
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
    const labels = ['Too weak', 'Fair', 'Good', 'Strong', 'Excellent'];
    const colors = ['#A61020', '#C45E2A', '#B5892A', '#3B6B4F', '#27593B'];
    return { score: score, label: pw ? labels[score] : 'Enter password', color: colors[score] || '#A61020' };
  }

  function eyeButtonHtml(targetId) {
    return (
      '<button type="button" class="password-toggle" data-toggle-pw="' + targetId + '" aria-label="Show password" title="Show or hide password">' +
        '<svg class="icon icon-sm eye-open" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>' +
        '<svg class="icon icon-sm eye-closed" viewBox="0 0 24 24" hidden><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.8 21.8 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 7 11 7a21.74 21.74 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>' +
      '</button>'
    );
  }

  function bindPasswordToggles(container) {
    container.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const input = container.querySelector('#' + btn.getAttribute('data-toggle-pw'));
        if (!input) return;
        const pos = input.selectionStart;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        btn.querySelector('.eye-open').hidden = show;
        btn.querySelector('.eye-closed').hidden = !show;
        input.focus();
        try { if (pos !== null) input.setSelectionRange(pos, pos); } catch (_) { /* ignore */ }
      });
    });
  }

  function startOfflineProfile() {
    window.SW.data.profile.mode = 'offline';
    if (!window.SW.data.profile.name) {
      window.SW.data.profile.name = 'Scholar';
    }
    window.SW.save();
    setSession({ mode: 'offline', email: 'offline@local' }, true);
    if (!window.SW.data.profile.onboarded) {
      window.SW_Nav.go('onboarding', false);
    } else {
      window.SW_Nav.go('dashboard', true);
    }
  }

  function syncCloudSession(user) {
    if (!user) return;
    window.SW.switchAccountScope && window.SW.switchAccountScope('cloud_' + user.id);
    setSession({ mode: 'cloud', email: user.email || '', userId: user.id }, true);
  }

  function renderLogin(container) {
    container.className = 'auth-card';
    const cloudReady = Boolean(window.SW_Cloud && window.SW_Cloud.isConfigured());
    container.innerHTML =
      '<div>' +
        '<span class="eyebrow eyebrow-dark">Welcome Back</span>' +
        '<h1 style="margin-top:6px;">Sign In</h1>' +
        '<p class="auth-sub">Access your degree wallet, notes, attendance, and archives.</p>' +
      '</div>' +
      '<div class="profile-notice">' +
        '<svg class="icon icon-sm" style="flex-shrink:0;margin-top:2px;" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>' +
        '<span>' + (cloudReady ? 'Connected to cloud authentication. Sessions stay active across visits.' : 'Cloud backend awaiting setup — sign in locally or Continue Offline as a student.') + '</span>' +
      '</div>' +
      '<form id="loginForm" class="auth-form" novalidate>' +
        '<div class="field"><label for="loginEmail">Email Address</label><input id="loginEmail" type="email" class="input" placeholder="student@college.edu" autocomplete="email" required></div>' +
        '<div class="field"><label for="loginPassword">Password</label><div class="password-wrap"><input id="loginPassword" type="password" class="input" placeholder="Enter your password" autocomplete="current-password" required>' + eyeButtonHtml('loginPassword') + '</div></div>' +
        '<div class="auth-row">' +
          '<label class="checkbox-label"><input type="checkbox" id="rememberMeCheck" checked> Remember Me</label>' +
          '<button type="button" class="auth-link" data-nav="forgot">Forgot Password?</button>' +
        '</div>' +
        '<label class="checkbox-label" style="font-size:13px;"><input type="checkbox" id="sharedDeviceCheck" ' + (window.SW.prefs.sharedDeviceMode ? 'checked' : '') + '> Shared-device mode (sign out when tab closes)</label>' +
        '<div id="loginError" class="field-error" hidden></div>' +
        '<button type="submit" class="btn btn-primary btn-lg">Sign In →</button>' +
      '</form>' +
      '<div class="auth-divider">or continue with</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
        '<button type="button" id="googleSignInBtn" class="btn btn-outline btn-sm">Google Sign-In</button>' +
        '<button type="button" id="continueOfflineBtn" class="btn btn-outline btn-sm">Continue Offline</button>' +
      '</div>' +
      '<p class="auth-footer-text">New to Semester Wallet? <button type="button" class="auth-link" data-nav="register">Create Account</button></p>';

    bindPasswordToggles(container);

    container.querySelector('#continueOfflineBtn').addEventListener('click', startOfflineProfile);
    container.querySelector('#googleSignInBtn').addEventListener('click', async () => {
      if (!cloudReady) {
        window.SW.toast('Cloud backend is not configured yet. Follow SUPABASE_SETUP.md to enable Google Sign-In.', 'warn');
        return;
      }
      const res = await window.SW_Cloud.signInWithGoogle();
      if (!res.ok) window.SW.toast(res.error || 'Google Sign-In could not start.', 'danger');
    });

    container.querySelector('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = container.querySelector('#loginError');
      errEl.hidden = true;
      const email = container.querySelector('#loginEmail').value.trim().toLowerCase();
      const pw = container.querySelector('#loginPassword').value;
      const remember = container.querySelector('#rememberMeCheck').checked;
      window.SW.prefs.sharedDeviceMode = container.querySelector('#sharedDeviceCheck').checked;
      window.SW.savePrefs();

      if (cloudReady) {
        const res = await window.SW_Cloud.signInWithPassword(email, pw);
        if (!res.ok) {
          errEl.textContent = res.error || 'Invalid email or password.';
          errEl.hidden = false;
          return;
        }
        setSession({ mode: 'cloud', email: res.user.email, userId: res.user.id }, remember);
        window.SW.toast('Welcome back!', 'ok');
        // Always open normal student dashboard first — NEVER auto-open Owner Console
        window.SW_Nav.go(window.SW.data.profile.onboarded ? 'dashboard' : 'onboarding', true);
        return;
      }

      const accounts = getAccounts();
      const acc = accounts.find((a) => a.email === email);
      if (!acc) {
        errEl.textContent = 'No local account found for that email. Create an account or Continue Offline.';
        errEl.hidden = false;
        return;
      }
      const computed = await window.SW.hashPassword(pw, acc.salt);
      if (computed !== acc.passwordHash) {
        errEl.textContent = 'Incorrect password. Please try again.';
        errEl.hidden = false;
        return;
      }

      window.SW.switchAccountScope && window.SW.switchAccountScope('local_' + acc.email);
      window.SW.data.profile.name = acc.name;
      window.SW.data.profile.email = acc.email;
      window.SW.data.profile.mode = 'local-account';
      window.SW.save();
      setSession({ mode: 'local-account', email: acc.email, name: acc.name }, remember);
      window.SW.toast('Welcome back, ' + acc.name + '!', 'ok');
      window.SW_Nav.go(window.SW.data.profile.onboarded ? 'dashboard' : 'onboarding', true);
    });
  }

  function renderRegister(container) {
    container.className = 'auth-card';
    container.innerHTML =
      '<div>' +
        '<span class="eyebrow eyebrow-dark">Start Your Degree Vault</span>' +
        '<h1 style="margin-top:6px;">Create Account</h1>' +
        '<p class="auth-sub">Creates a private local account in this browser. No raw passwords are stored.</p>' +
      '</div>' +
      '<form id="registerForm" class="auth-form" novalidate>' +
        '<div class="field"><label for="regName">Full Name</label><input id="regName" type="text" class="input" placeholder="e.g., Thaneesh V" required></div>' +
        '<div class="field"><label for="regEmail">Email Address</label><input id="regEmail" type="email" class="input" placeholder="student@college.edu" autocomplete="email" required></div>' +
        '<div class="field"><label for="regPassword">Password</label><div class="password-wrap"><input id="regPassword" type="password" class="input" placeholder="Create a strong password" autocomplete="new-password" required>' + eyeButtonHtml('regPassword') + '</div>' +
          '<div class="strength-meter"><div class="strength-bars" id="pwBars"><span></span><span></span><span></span><span></span></div><span class="strength-label" id="pwLabel">Enter password</span></div>' +
        '</div>' +
        '<div class="field"><label for="regConfirm">Confirm Password</label><div class="password-wrap"><input id="regConfirm" type="password" class="input" placeholder="Re-enter password" autocomplete="new-password" required>' + eyeButtonHtml('regConfirm') + '</div></div>' +
        '<div id="regError" class="field-error" hidden></div>' +
        '<button type="submit" class="btn btn-primary btn-lg">Create Account →</button>' +
      '</form>' +
      '<p class="auth-footer-text">Already have an account? <button type="button" class="auth-link" data-nav="login">Sign In</button></p>';

    bindPasswordToggles(container);

    const pwInput = container.querySelector('#regPassword');
    const bars = container.querySelectorAll('#pwBars span');
    const label = container.querySelector('#pwLabel');
    pwInput.addEventListener('input', () => {
      const info = evaluateStrength(pwInput.value);
      bars.forEach((b, idx) => {
        b.style.backgroundColor = idx < info.score ? info.color : 'rgba(121, 11, 19, 0.14)';
      });
      label.textContent = info.label;
      label.style.color = info.color;
    });

    container.querySelector('#registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = container.querySelector('#regError');
      errEl.hidden = true;
      const name = container.querySelector('#regName').value.trim();
      const email = container.querySelector('#regEmail').value.trim().toLowerCase();
      const pw = pwInput.value;
      const confirmPw = container.querySelector('#regConfirm').value;

      if (!name || !email || !email.includes('@')) {
        errEl.textContent = 'Please enter a valid full name and email address.';
        errEl.hidden = false;
        return;
      }
      if (pw.length < 6) {
        errEl.textContent = 'Password must be at least 6 characters long.';
        errEl.hidden = false;
        return;
      }
      if (pw !== confirmPw) {
        errEl.textContent = 'Passwords do not match.';
        errEl.hidden = false;
        return;
      }
      if (window.SW_Cloud && window.SW_Cloud.isConfigured()) {
        const res = await window.SW_Cloud.signUp(email, pw, name);
        if (!res.ok) {
          errEl.textContent = res.error || 'Could not create account.';
          errEl.hidden = false;
          return;
        }
        if (res.needsVerification) {
          window.SW.toast('Account created! Check your email inbox to verify your address before signing in.', 'ok');
          window.SW_Nav.go('login', false);
          return;
        }
        syncCloudSession(res.user);
        window.SW.toast('Account created! Complete your academic profile.', 'ok');
        window.SW_Nav.go('onboarding', false);
        return;
      }
      const accounts = getAccounts();
      if (accounts.some((a) => a.email === email)) {
        errEl.textContent = 'A local account with this email already exists.';
        errEl.hidden = false;
        return;
      }
      const salt = window.SW.randomSalt();
      const passwordHash = await window.SW.hashPassword(pw, salt);
      accounts.push({ name: name, email: email, role: 'STUDENT', salt: salt, passwordHash: passwordHash, createdAt: new Date().toISOString() });
      saveAccounts(accounts);

      window.SW.switchAccountScope && window.SW.switchAccountScope('local_' + email);
      window.SW.data.profile.name = name;
      window.SW.data.profile.email = email;
      window.SW.data.profile.mode = 'local-account';
      window.SW.save();
      setSession({ mode: 'local-account', email: email, name: name }, true);
      window.SW.toast('Account created! Complete your academic profile.', 'ok');
      window.SW_Nav.go('onboarding', false);
    });
  }

  function renderForgot(container) {
    container.className = 'auth-card';
    container.innerHTML =
      '<div>' +
        '<span class="eyebrow eyebrow-dark">Account Recovery</span>' +
        '<h1 style="margin-top:6px;">Reset Password</h1>' +
        '<p class="auth-sub">Reset the password for your local browser account, or reconnect cloud recovery when configured.</p>' +
      '</div>' +
      '<form id="forgotForm" class="auth-form">' +
        '<div class="field"><label for="recEmail">Registered Email</label><input id="recEmail" type="email" class="input" placeholder="student@college.edu" required></div>' +
        '<div class="field"><label for="recNewPw">New Password</label><div class="password-wrap"><input id="recNewPw" type="password" class="input" placeholder="Minimum 6 characters" required>' + eyeButtonHtml('recNewPw') + '</div></div>' +
        '<div id="recMsg" class="field-error" hidden></div>' +
        '<button type="submit" class="btn btn-primary btn-lg">Update Local Password</button>' +
      '</form>' +
      '<p class="auth-footer-text"><button type="button" class="auth-link" data-nav="login">← Back to Sign In</button></p>';
    bindPasswordToggles(container);

    container.querySelector('#forgotForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = container.querySelector('#recEmail').value.trim().toLowerCase();
      const newPw = container.querySelector('#recNewPw').value;
      const msg = container.querySelector('#recMsg');
      if (window.SW_Cloud && window.SW_Cloud.isConfigured()) {
        const res = await window.SW_Cloud.sendPasswordReset(email);
        if (!res.ok) { msg.textContent = res.error || 'Reset email failed.'; msg.hidden = false; return; }
        window.SW.toast('Password reset link sent to your email.', 'ok');
        window.SW_Nav.go('login', false);
        return;
      }
      const accounts = getAccounts();
      const acc = accounts.find((a) => a.email === email);
      if (!acc) {
        msg.textContent = 'No local account matches that email address.';
        msg.hidden = false;
        return;
      }
      if (newPw.length < 6) {
        msg.textContent = 'New password must be at least 6 characters.';
        msg.hidden = false;
        return;
      }
      acc.salt = window.SW.randomSalt();
      acc.passwordHash = await window.SW.hashPassword(newPw, acc.salt);
      saveAccounts(accounts);
      window.SW.toast('Local password updated. You can now sign in.', 'ok');
      window.SW_Nav.go('login', false);
    });
  }

  function renderOnboarding(container) {
    container.className = 'auth-card onboarding-card';
    const p = window.SW.data.profile;
    container.innerHTML =
      '<div>' +
        '<span class="eyebrow eyebrow-dark">Personalize Your Degree</span>' +
        '<h1 style="margin-top:6px;">Student Profile</h1>' +
        '<p class="auth-sub">These details customize your greeting, wallet cards, and academic archives. You can edit them anytime.</p>' +
      '</div>' +
      '<form id="onboardingForm" class="form-grid">' +
        '<div class="field"><label for="obName">Full Name *</label><input id="obName" class="input" value="' + window.SW.esc(p.name) + '" placeholder="e.g., Thaneesh V" required></div>' +
        '<div class="field"><label for="obUniversity">University *</label><input id="obUniversity" class="input" value="' + window.SW.esc(p.university) + '" placeholder="e.g., Anna University" required></div>' +
        '<div class="field"><label for="obCollege">College *</label><input id="obCollege" class="input" value="' + window.SW.esc(p.college) + '" placeholder="College name" required></div>' +
        '<div class="field"><label for="obDegree">Degree *</label><input id="obDegree" class="input" value="' + window.SW.esc(p.degree) + '" placeholder="e.g., B.E. / B.Tech / B.Sc" required></div>' +
        '<div class="field"><label for="obBranch">Branch / Major *</label><input id="obBranch" class="input" value="' + window.SW.esc(p.branch) + '" placeholder="e.g., Computer Science" required></div>' +
        '<div class="field"><label for="obRegulation">Academic Regulation</label><input id="obRegulation" class="input" value="' + window.SW.esc(p.regulation) + '" placeholder="e.g., R2021 / R2025"></div>' +
        '<div class="field"><label for="obAdmYear">Admission Year</label><input id="obAdmYear" type="number" min="2015" max="2035" class="input" value="' + window.SW.esc(p.admissionYear) + '"></div>' +
        '<div class="field"><label for="obProgramLen">Total Semesters</label><select id="obProgramLen" class="select">' +
          [4, 6, 8, 10].map((n) => '<option value="' + n + '" ' + (Number(p.programLength) === n ? 'selected' : '') + '>' + n + ' Semesters</option>').join('') +
        '</select></div>' +
        '<div class="field"><label for="obCurSem">Current Semester</label><select id="obCurSem" class="select">' +
          Array.from({ length: Number(p.programLength) || 8 }, (_, i) => i + 1).map((n) => '<option value="' + n + '" ' + (Number(p.currentSemester) === n ? 'selected' : '') + '>Semester ' + n + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label for="obRoll">Roll Number (Optional)</label><input id="obRoll" class="input" value="' + window.SW.esc(p.rollNumber) + '" placeholder="Optional"></div>' +
        '<div class="field col-span-full"><label for="obAvatar">Profile Picture (Optional)</label><input id="obAvatar" type="file" accept="image/*" class="input"></div>' +
        '<div class="col-span-full" style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">' +
          (p.onboarded ? '<button type="button" class="btn btn-outline" data-nav="dashboard">Cancel</button>' : '') +
          '<button type="submit" class="btn btn-primary btn-lg">Save &amp; Open Wallet →</button>' +
        '</div>' +
      '</form>';

    let avatarUrl = p.avatarDataUrl || '';
    const progSel = container.querySelector('#obProgramLen');
    const curSemSel = container.querySelector('#obCurSem');
    progSel?.addEventListener('change', () => {
      const len = Number(progSel.value) || 8;
      const prev = Math.min(len, Number(curSemSel.value) || 1);
      curSemSel.innerHTML = Array.from({ length: len }, (_, i) => i + 1)
        .map((n) => '<option value="' + n + '" ' + (n === prev ? 'selected' : '') + '>Semester ' + n + '</option>').join('');
    });
    container.querySelector('#obAvatar').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        window.SW.toast('Please choose an avatar image smaller than 2 MB.', 'warn');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => { avatarUrl = String(reader.result || ''); };
      reader.readAsDataURL(file);
    });

    container.querySelector('#onboardingForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const progLen = Number(container.querySelector('#obProgramLen').value) || 8;
      const curSem = Math.min(progLen, Number(container.querySelector('#obCurSem').value) || 1);
      Object.assign(window.SW.data.profile, {
        name: container.querySelector('#obName').value.trim(),
        university: container.querySelector('#obUniversity').value.trim(),
        college: container.querySelector('#obCollege').value.trim(),
        degree: container.querySelector('#obDegree').value.trim(),
        branch: container.querySelector('#obBranch').value.trim(),
        regulation: container.querySelector('#obRegulation').value.trim(),
        admissionYear: Number(container.querySelector('#obAdmYear').value) || new Date().getFullYear(),
        programLength: progLen,
        currentSemester: curSem,
        rollNumber: container.querySelector('#obRoll').value.trim(),
        avatarDataUrl: avatarUrl,
        onboarded: true
      });
      window.SW.save();
      if (!hasActiveSession()) {
        setSession({ mode: 'offline', email: 'offline@local' }, true);
      }
      window.SW.toast('Profile saved! Welcome, ' + window.SW.data.profile.name + '.', 'ok');
      window.SW_Nav.go('dashboard', true);
    });
  }

  function renderResetPassword(container) {
    container.className = 'auth-card';
    container.innerHTML =
      '<div><span class="eyebrow eyebrow-dark">Secure Recovery</span><h1 style="margin-top:6px;">Set New Password</h1><p class="auth-sub">Choose a new strong password for your Semester Wallet account.</p></div>' +
      '<form id="resetPwForm" class="auth-form">' +
        '<div class="field"><label for="rpNewPw">New Password</label><div class="password-wrap"><input id="rpNewPw" type="password" class="input" placeholder="Minimum 6 characters" required>' + eyeButtonHtml('rpNewPw') + '</div></div>' +
        '<div id="rpMsg" class="field-error" hidden></div>' +
        '<button type="submit" class="btn btn-primary btn-lg">Update Password</button>' +
      '</form>';
    bindPasswordToggles(container);
    container.querySelector('#resetPwForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = container.querySelector('#rpNewPw').value;
      const msg = container.querySelector('#rpMsg');
      if (pw.length < 6) { msg.textContent = 'Password must be at least 6 characters.'; msg.hidden = false; return; }
      const res = await window.SW_Cloud.updatePassword(pw);
      if (!res.ok) { msg.textContent = res.error || 'Could not update password.'; msg.hidden = false; return; }
      window.SW.toast('Password updated successfully!', 'ok');
      window.SW_Nav.go('dashboard', false);
    });
  }

  function logout() {
    clearSession();
    window.SW_Cloud && window.SW_Cloud.signOut();
    window.SW_Owner && window.SW_Owner.resetOwnerState();
    window.SW.toast('Signed out of Semester Wallet.', 'ok');
    window.SW_Nav.go('home', false);
  }

  window.SW_Auth = {
    render: function (mode) {
      const container = document.getElementById('authCardContainer');
      if (!container) return;
      if (mode === 'register') renderRegister(container);
      else if (mode === 'forgot') renderForgot(container);
      else if (mode === 'reset_password') renderResetPassword(container);
      else if (mode === 'onboarding') renderOnboarding(container);
      else renderLogin(container);
    },
    syncCloudSession: syncCloudSession,
    hasActiveSession: hasActiveSession,
    renewSession: renewSession,
    logout: logout,
    startOfflineProfile: startOfflineProfile,
    revokeAllSessions: function () {
      window.SW.data.sessionsLog.forEach((s) => { s.active = false; });
      clearSession();
      window.SW.toast('All local sessions revoked.', 'warn');
      window.SW_Nav.go('login', false);
    }
  };
})();
