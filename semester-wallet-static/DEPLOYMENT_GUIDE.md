# Semester Wallet 2.0 — Production HTTPS Deployment Checklist

Your existing `js/supabase-config.js` credentials are **preserved untouched**. Never commit or upload `service_role` keys, database passwords, or `GEMINI_API_KEY`.

## Option A — Cloudflare Pages / Netlify / GitHub Pages
1. Push the project folder (excluding any private backups, `.env`, or local documents) to a GitHub repository (or drag into Netlify Drop / Cloudflare Pages).
2. No build command is needed — output directory is `.` (root containing `index.html`).
3. Copy your permanent HTTPS URL (e.g., `https://semester-wallet.pages.dev`).

## Post-Deployment Auth Configuration
1. **Supabase → Authentication → URL Configuration:**
   - **Site URL:** `https://YOUR-PRODUCTION-DOMAIN`
   - **Redirect URLs:** Add `https://YOUR-PRODUCTION-DOMAIN` and `https://YOUR-PRODUCTION-DOMAIN/index.html` (keep approved local redirects if needed).
2. **Google Cloud Console → Credentials → OAuth 2.0 Client:**
   - **Authorized JavaScript Origins:** Add `https://YOUR-PRODUCTION-DOMAIN`.
   - **Authorized Redirect URIs:** Keep `https://kysuqpqiduzbmwdmuuys.supabase.co/auth/v1/callback`.

## Remaining External Setup Steps
1. Run **[supabase/migrations/002_storage_sharing_and_jobs.sql](supabase/migrations/002_storage_sharing_and_jobs.sql)** in Supabase **SQL Editor** (fixes Storage ownership & active-account checks, adds `ai_usage_daily` limit RPC, and preserves all existing data).
2. Deploy **Semester AI Proxy**:
   ```bash
   supabase secrets set GEMINI_API_KEY=YOUR_REAL_GEMINI_KEY
   supabase functions deploy ai-proxy
   ```
   Then paste the deployed Edge Function URL into `aiEndpointUrl` inside `js/supabase-config.js`.
3. (Optional) Enable `pg_cron` in **Supabase → Database → Extensions** and uncomment the hourly announcement expiry schedule in Migration 002.

## Security Hygiene Before Going Public
- Confirm `js/supabase-config.js` contains **only** the public Project URL and Publishable Key.
- Verify `thaneesh1910@gmail.com` is the sole row in `public.app_owner`.
- Test with `Owner`, `Student A`, and `Student B` accounts (see Final Completion Report).
