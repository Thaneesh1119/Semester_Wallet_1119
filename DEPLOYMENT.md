# Deployment Guide – Vercel + Supabase

## 1. Supabase Setup
1. Create a new Supabase project at https://supabase.com.
2. Open **SQL Editor** and execute in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_storage.sql`
3. Under **Authentication → Providers**, enable **Email** (with confirmation enabled) and **Google OAuth** (set authorized redirect URI to `https://<your-supabase-ref>.supabase.co/auth/v1/callback`).
4. Under **Authentication → URL Configuration**, set Site URL to your Vercel domain and add `https://<your-domain>/api/auth/callback` and `https://<your-domain>/auth/reset-password` to Redirect URLs.
5. Copy `Project URL`, `anon public key`, and `service_role key` (server-side only!).

## 2. Vercel Deployment
1. Push the repository to GitHub / GitLab and import into Vercel.
2. Configure Environment Variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (default `gemini-2.5-flash`)
   - `NEXT_PUBLIC_APP_URL` (`https://<your-domain>`)
3. Deploy and verify backend connectivity at `https://<your-domain>/api/health`.
4. Confirm `supabase.configured === true` and `gemini.configured === true` before enabling production student onboarding.
