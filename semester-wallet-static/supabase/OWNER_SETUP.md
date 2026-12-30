# Owner Console — Secure Backend Setup Guide

Semester Wallet enforces **exclusive single-owner access** through your backend database (Supabase Auth + PostgreSQL Row Level Security). It **never** trusts `localStorage`, hidden buttons, secret URLs, or hardcoded frontend passwords.

## 1. Create Your Supabase Project
1. Create a free project at Supabase.
2. Open **SQL Editor** and run the complete script in [`owner_console_schema.sql`](owner_console_schema.sql).
3. Create your single Owner account via **Authentication → Users** (or sign up normally once).
4. Copy that account's **User UUID** and insert it **once** as the sole authorized owner in SQL Editor:

```sql
insert into public.app_owner (id, owner_user_id)
values (1, 'PASTE-YOUR-VERIFIED-OWNER-UUID-HERE');

update public.profiles
set role = 'OWNER'
where id = 'PASTE-YOUR-VERIFIED-OWNER-UUID-HERE';
```

> **Note:** No student can ever self-assign `OWNER`, change their role, or become owner by being the first registered user.

## 2. Create Private Storage Bucket
1. Open **Storage → Buckets → New Bucket**.
2. Name it `academic-files` and set **Public = OFF**.
3. Apply storage policies restricting `SELECT`, `INSERT`, `UPDATE`, and `DELETE` strictly to `(storage.foldername(name))[1] = auth.uid()::text`.

## 3. Connect Frontend (Public Anon Credentials Only)
1. Open Semester Wallet → **Settings → Optional Cloud & AI Backend Configuration**.
2. Enter:
   - **Supabase Project URL** (`https://your-project.supabase.co`)
   - **Supabase Anon Public Key** (never your `service_role` secret key!)
   - **Remote AI Backend URL** (optional HTTPS Gemini proxy keeping `GEMINI_API_KEY` server-side)
3. Enable **2FA (MFA / TOTP)** on your Supabase owner account for extra protection.

## 4. Offline Preview Mode (Before Connecting Cloud)
When no Supabase URL is configured yet, **all normal accounts remain `STUDENT`** and cannot access Owner Console by editing `localStorage` or visiting `#owner`.

To evaluate the Owner Console interface locally before deploying Supabase, open **Settings → Owner Console Setup & Preview** and click **Launch Isolated Local Preview**. It sets a **temporary in-memory runtime flag** that:
- Always starts in **View Mode** (never Edit Mode).
- Clearly displays a **LOCAL PREVIEW — NOT BACKEND-VERIFIED** notice.
- Clears automatically on every page refresh, logout, or browser restart.
- Enforces the exact same strict file ownership rules (cannot modify or delete another user's uploaded files).
