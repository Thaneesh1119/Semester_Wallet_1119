/* ============================================================
   SEMESTER WALLET 2.0 — SUPABASE PUBLIC CONFIGURATION
   Developer-managed file (NOT editable by students in the UI).

   SECURITY RULES:
   - Paste ONLY your Supabase Project URL and Publishable / Anon Key.
   - NEVER paste your service_role secret key, database password,
     or GEMINI_API_KEY anywhere in frontend files.
   - See SUPABASE_SETUP.md for exact step-by-step instructions.
   ============================================================ */

window.SW_SUPABASE_CONFIG = {
  // 1. Supabase Project URL (e.g., 'https://abcdefghijklmno.supabase.co')
url: 'https://kysuqpqiduzbmwdmuuys.supabase.co',
  // 2. Supabase Publishable / Anon Public Key (starts with 'sb_publishable_' or 'eyJ...')


publishableKey: 'sb_publishable_89xPpWlVWDuUlVfAx8DWnA_O3CNHsdY',
  // 3. Private Supabase Storage bucket for uploaded academic files
  storageBucket: 'academic-files',

  // 4. Optional HTTPS remote AI proxy endpoint (keeps Gemini API key server-side)
  aiEndpointUrl: '',

  // 5. Optional explicit OAuth/reset redirect URL (leave blank to auto-detect on http/https)
  redirectUrl: ''
};
