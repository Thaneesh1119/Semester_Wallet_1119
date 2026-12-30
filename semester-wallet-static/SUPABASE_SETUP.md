# Semester Wallet 2.0 — Supabase Setup Guide

Follow these 8 simple steps to activate real cloud authentication, database sync, Realtime updates, Storage, and exclusive verified Owner Console access for **`thaneesh1910@gmail.com`**.

---

## 1. Create or Select Your Supabase Project
1. Sign in to **Supabase** (https://supabase.com/dashboard).
2. Click **New Project** (or select your existing Semester Wallet project).
3. Choose a strong database password and save it privately (never paste it into frontend files).

## 2. Find Your Project URL
1. In your Supabase dashboard, click **Project Settings → API** (or **Connect**).
2. Copy **Project URL** — looks like:
   `https://abcdefghijklmno.supabase.co`

## 3. Find Your Publishable / Anon Public Key
1. On the same **API** page, copy the **Publishable Key** (or legacy **anon public** key).
2. **NEVER** copy or share the `service_role` / secret key.

## 4. Enter These Public Credentials in Your App
Open [js/supabase-config.js](js/supabase-config.js) and paste ONLY your Project URL and Publishable Key:

```js
window.SW_SUPABASE_CONFIG = {
  url: 'https://YOUR-PROJECT.supabase.co',
  publishableKey: 'YOUR-PUBLISHABLE-OR-ANON-KEY',
  storageBucket: 'academic-files',
  aiEndpointUrl: '',
  redirectUrl: ''
};
```

> Public backend configuration is intentionally **removed** from the student Settings UI so students cannot tamper with or see backend settings.

## 5. Run the Complete Database SQL Migration
1. Open **Supabase Dashboard → SQL Editor → New Query**.
2. Paste the entire contents of [supabase/migrations/001_complete_schema.sql](supabase/migrations/001_complete_schema.sql) and click **Run**.
3. Create the private Storage bucket in **Storage → New Bucket**:
   - Name: **`academic-files`**
   - Public: **OFF** (private)
4. Run [supabase/migrations/002_storage_sharing_and_jobs.sql](supabase/migrations/002_storage_sharing_and_jobs.sql) in **SQL Editor** so other students can download **shared, unhidden** files safely while `INSERT` / `UPDATE` / `DELETE` remain strictly locked to the original uploader.
5. (Optional — Live Semester AI) Deploy the server-side Gemini proxy Edge Function keeping your API key out of frontend JS:
   ```bash
   supabase secrets set GEMINI_API_KEY=your_gemini_key
   supabase functions deploy ai-proxy
   ```
   Then set `aiEndpointUrl` in `js/supabase-config.js` to your deployed Edge Function HTTPS URL.

## 6. Enable Google Authentication & Redirect URLs
1. In **Supabase → Authentication → Providers → Google**, toggle **Enable** and enter your Google OAuth Client ID & Secret (obtained from Google Cloud Console).
2. Under **Authentication → URL Configuration**:
   - Set **Site URL** to your deployed HTTPS URL (e.g., `https://yourusername.github.io/semester-wallet/`).
   - Add the same URL to **Redirect URLs**.
3. Under **Authentication → Providers → Email**, keep **Confirm Email** enabled so ownership strictly requires a verified email.

## 7. Register Your Single Verified Owner UUID
1. Sign up once on your Semester Wallet login page using **`thaneesh1910@gmail.com`** and verify the confirmation email (or sign in via Google using `thaneesh1910@gmail.com`).
2. Open **Supabase → Authentication → Users**, find `thaneesh1910@gmail.com`, and copy its **User UID (UUID)**.
3. Run this once in **SQL Editor**:

```sql
insert into public.app_owner (id, owner_user_id, owner_email)
values (1, 'PASTE-YOUR-VERIFIED-UUID-HERE', 'thaneesh1910@gmail.com')
on conflict (id) do update
set owner_user_id = excluded.owner_user_id,
    owner_email = excluded.owner_email;

update public.profiles
set role = 'OWNER'
where id = 'PASTE-YOUR-VERIFIED-UUID-HERE';
```

## 8. Confirm Exclusive Ownership
Run this check in **SQL Editor**:

```sql
select ao.owner_user_id, ao.owner_email, u.email_confirmed_at
from public.app_owner ao
join auth.users u on u.id = ao.owner_user_id;
```

- Exactly **1 row** must exist for `thaneesh1910@gmail.com` with a non-null `email_confirmed_at`.
- Sign in as `thaneesh1910@gmail.com` → the normal student dashboard opens, and **Owner Console** appears discreetly in your sidebar and profile dropdown.
- Sign in as any other email (or continue offline) → **Owner Console** is completely invisible and `#owner` access is denied.
- Even as the owner, you **cannot** modify, replace, or delete another student's original uploaded files (enforced at both PostgreSQL RLS and Storage policy levels).
