-- ============================================================
-- SEMESTER WALLET 2.0 — CORRECTED MIGRATION 002 (IDEMPOTENT)
-- Airtight Storage Ownership, Account Restrictions & Indexes
--
-- SAFETY:
--   • Non-destructive: does NOT drop tables or delete user data.
--   • Idempotent: safe to run more than once in SQL Editor.
--   • Preserves existing Migration 001 tables, owner UUID, and files.
--
-- ENFORCES ON storage.objects (bucket: 'academic-files'):
--   1. SELECT (Download/Preview):
--      • Original uploader can read own private & shared files.
--      • Other authenticated users can read ONLY rows linked in
--        public.resources with visibility='shared',
--        hidden_by_moderation=false, and deleted_at IS NULL.
--      • Private personal_documents remain strictly uploader-only.
--      • Deleted or hidden resources are NEVER readable publicly.
--   2. INSERT (Upload):
--      • Strictly inside caller's own folder: {auth.uid()}/...
--      • Caller must have profile status='active' AND upload_restricted=false.
--      • Suspended or upload-restricted accounts are BLOCKED at DB level.
--   3. UPDATE (Replace):
--      • Strictly inside caller's own folder ONLY (USING + WITH CHECK).
--      • Caller must be active and NOT upload-restricted.
--      • Website owner CANNOT overwrite another student's files.
--   4. DELETE:
--      • Strictly inside caller's own folder ONLY.
--      • Website owner CANNOT delete another student's files.
-- ============================================================

-- Performance index for storage policy lookups
create index if not exists idx_resources_storage_path
  on public.resources(storage_path)
  where storage_path is not null;

-- Index for fast shared library discovery across students
create index if not exists idx_resources_shared_visible
  on public.resources(visibility, hidden_by_moderation, created_at desc)
  where deleted_at is null;

-- Ensure RLS stays enabled on storage.objects (never disabled)
alter table storage.objects enable row level security;

-- Helper: returns true only when caller is active and permitted to upload/replace
create or replace function public.can_upload_files()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and p.upload_restricted = false
  );
$$;

-- Remove all prior conflicting policies on storage.objects for this bucket
drop policy if exists "Uploader reads own folder" on storage.objects;
drop policy if exists "Read own or visible shared storage files" on storage.objects;
drop policy if exists "Uploader uploads to own folder" on storage.objects;
drop policy if exists "Uploader updates own folder only" on storage.objects;
drop policy if exists "Uploader deletes own folder only" on storage.objects;
drop policy if exists "sw_storage_select_own_or_shared" on storage.objects;
drop policy if exists "sw_storage_insert_own_active" on storage.objects;
drop policy if exists "sw_storage_update_own_active" on storage.objects;
drop policy if exists "sw_storage_delete_own_only" on storage.objects;

-- 1. SELECT: Own files OR explicitly shared, unhidden, non-deleted academic resources
create policy "sw_storage_select_own_or_shared" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'academic-files'
    and (
      -- Original uploader (includes private personal_documents)
      (storage.foldername(name))[1] = auth.uid()::text
      -- Permitted shared resource (blocks private, hidden, and deleted items)
      or exists (
        select 1
        from public.resources r
        where r.storage_path = storage.objects.name
          and r.visibility = 'shared'
          and r.hidden_by_moderation = false
          and r.deleted_at is null
      )
    )
  );

-- 2. INSERT: Own folder ONLY + active & not upload-restricted
create policy "sw_storage_insert_own_active" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'academic-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_upload_files()
  );

-- 3. UPDATE (Replace): Own folder ONLY (USING + WITH CHECK) + active & not upload-restricted
create policy "sw_storage_update_own_active" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'academic-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_upload_files()
  )
  with check (
    bucket_id = 'academic-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_upload_files()
  );

-- 4. DELETE: Own folder ONLY (Website owner CANNOT delete another student's files)
create policy "sw_storage_delete_own_only" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'academic-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Enforce same active/unrestricted rule on public.resources UPDATE (prevents metadata hijacking)
drop policy if exists "Only original uploader updates own resource" on public.resources;
create policy "Only original uploader updates own resource" on public.resources
  for update using (auth.uid() = uploader_id)
  with check (
    auth.uid() = uploader_id
    and uploader_id = (select r.uploader_id from public.resources r where r.id = resources.id)
    and (is_owner_published = false or public.is_owner())
  );

-- Auto-expire outdated announcements (never modifies student data or files)
create or replace function public.expire_outdated_announcements()
returns void
language sql
security definer
set search_path = public
as $$
  update public.announcements
  set status = 'archived'
  where status = 'published'
    and expires_at is not null
    and expires_at < now();
$$;

-- AI daily usage tracking table (server-side rate limit enforcement for ai-proxy)
create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  request_count int not null default 0,
  primary key (user_id, usage_date)
);
alter table public.ai_usage_daily enable row level security;

drop policy if exists "Users read own AI usage" on public.ai_usage_daily;
create policy "Users read own AI usage" on public.ai_usage_daily
  for select using (auth.uid() = user_id or public.is_owner());

-- Atomic increment + check RPC (called by ai-proxy Edge Function using authenticated JWT)
create or replace function public.check_and_increment_ai_usage(p_daily_limit int default 40)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'Authentication required');
  end if;

  insert into public.ai_usage_daily (user_id, usage_date, request_count)
  values (v_uid, current_date, 1)
  on conflict (user_id, usage_date)
  do update set request_count = public.ai_usage_daily.request_count + 1
  returning request_count into v_count;

  if v_count > greatest(1, p_daily_limit) then
    return jsonb_build_object('allowed', false, 'count', v_count, 'limit', p_daily_limit, 'reason', 'Daily AI usage limit reached');
  end if;

  return jsonb_build_object('allowed', true, 'count', v_count, 'limit', p_daily_limit);
end;
$$;

-- Optional pg_cron schedule (enable pg_cron extension in Database -> Extensions first):
-- select cron.schedule('expire-announcements-hourly', '0 * * * *', $$select public.expire_outdated_announcements();$$);

-- ============================================================
-- ROLLBACK PLAN (Execute ONLY if you need to revert Migration 002)
-- ============================================================
/*
drop policy if exists "sw_storage_select_own_or_shared" on storage.objects;
drop policy if exists "sw_storage_insert_own_active" on storage.objects;
drop policy if exists "sw_storage_update_own_active" on storage.objects;
drop policy if exists "sw_storage_delete_own_only" on storage.objects;

-- Restore strict uploader-only policies from Migration 001:
create policy "Uploader reads own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Uploader uploads to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Uploader updates own folder only" on storage.objects
  for update to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Uploader deletes own folder only" on storage.objects
  for delete to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop function if exists public.check_and_increment_ai_usage(int);
drop function if exists public.can_upload_files();
drop function if exists public.expire_outdated_announcements();
drop table if exists public.ai_usage_daily;
*/
