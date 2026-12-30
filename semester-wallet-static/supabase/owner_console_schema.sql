-- ============================================================
-- SEMESTER WALLET 2.0 — SUPABASE PRODUCTION SCHEMA & RLS
-- Enforces:
--   1. Exactly ONE verified OWNER (app_owner.owner_user_id)
--   2. Every new signup ALWAYS gets role = 'STUDENT'
--   3. Strict File Ownership: even the OWNER CANNOT update,
--      replace, or delete another user's uploaded resource
--   4. Immutable Audit Logs (append-only)
--   5. Draft / Published / Version Time Machine separation
--   6. Private documents remain strictly private to uploader
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Single Authorized Owner Registry (Service-role write ONLY)
create table if not exists public.app_owner (
  id smallint primary key default 1 check (id = 1),
  owner_user_id uuid not null references auth.users(id),
  configured_at timestamptz not null default now()
);
alter table public.app_owner enable row level security;
-- No public insert/update/delete policies allowed. Set once via SQL editor / service role.

-- 2. User Profiles (role locked to STUDENT except matching app_owner)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'STUDENT' check (role in ('STUDENT', 'OWNER')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  upload_restricted boolean not null default false,
  restriction_reason text,
  university text,
  college text,
  degree text,
  branch text,
  current_semester int default 1,
  regulation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Helper: True ONLY for the single verified backend owner
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_owner
    where owner_user_id = auth.uid()
  );
$$;

-- Trigger: Force every new signup to STUDENT unless manually set in app_owner
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'STUDENT'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Profiles policies
create policy "Users view own profile" on public.profiles
  for select using (auth.uid() = id or public.is_owner());

create policy "Users update own profile except role/status" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
    and status = (select status from public.profiles where id = auth.uid())
    and upload_restricted = (select upload_restricted from public.profiles where id = auth.uid())
  );

create policy "Owner suspends or restricts accounts only" on public.profiles
  for update using (public.is_owner())
  with check (public.is_owner() and role = (select role from public.profiles where id = profiles.id));

-- 3. Website Configuration (Drafts, Published, Version Time Machine)
create table if not exists public.website_config (
  id smallint primary key default 1 check (id = 1),
  version int not null default 1,
  published_json jsonb not null default '{}'::jsonb,
  draft_json jsonb,
  maintenance_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.website_config enable row level security;

create policy "Anyone can read published website config" on public.website_config
  for select using (true);
create policy "Only verified owner edits website config" on public.website_config
  for all using (public.is_owner()) with check (public.is_owner());

create table if not exists public.website_versions (
  id uuid primary key default gen_random_uuid(),
  version int not null,
  summary text,
  changes_json jsonb not null default '[]'::jsonb,
  snapshot_json jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.website_versions enable row level security;
create policy "Only owner reads/writes versions" on public.website_versions
  for all using (public.is_owner()) with check (public.is_owner());

-- 4. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  link text,
  priority text not null default 'normal' check (priority in ('normal','important','urgent')),
  pinned boolean default false,
  show_banner boolean default false,
  audience text default 'all',
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  publish_at timestamptz,
  expires_at timestamptz,
  reads_count int default 0,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy "Public reads published announcements" on public.announcements
  for select using (status = 'published' or public.is_owner());
create policy "Only owner manages announcements" on public.announcements
  for all using (public.is_owner()) with check (public.is_owner());

-- 5. STRICT FILE OWNERSHIP: Academic Resources & Private Documents
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null default auth.uid() references auth.users(id),
  uploader_name text not null,
  title text not null,
  description text default '',
  subject text,
  semester int,
  unit text,
  category text,
  storage_path text not null,
  mime_type text,
  file_size bigint default 0,
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  hidden_by_moderation boolean not null default false,
  moderation_reason text,
  is_owner_published boolean not null default false,
  downloads_count int not null default 0,
  deleted_at timestamptz, -- soft delete for personal recycle bin
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.resources enable row level security;

-- Read: Uploader ALWAYS reads own; shared & unhidden readable by authenticated users.
-- Owner CANNOT read another user's private document.
create policy "Read own or visible shared resources" on public.resources
  for select using (
    auth.uid() = uploader_id
    or (visibility = 'shared' and hidden_by_moderation = false and deleted_at is null)
  );

-- Insert: Uploader ID strictly equals authenticated auth.uid()
create policy "Users upload own files only" on public.resources
  for insert with check (
    auth.uid() = uploader_id
    and is_owner_published = (is_owner_published and public.is_owner())
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.status = 'active' and p.upload_restricted = false
    )
  );

-- UPDATE: STRICTLY uploader_id = auth.uid()! Website owner CANNOT modify another user's file!
create policy "Only original uploader updates own file" on public.resources
  for update using (auth.uid() = uploader_id)
  with check (auth.uid() = uploader_id and uploader_id = (select uploader_id from public.resources r where r.id = resources.id));

-- DELETE: STRICTLY uploader_id = auth.uid()! Website owner CANNOT delete another user's file!
create policy "Only original uploader deletes own file" on public.resources
  for delete using (auth.uid() = uploader_id);

-- Separate RPC for Owner Moderation (visibility flag ONLY — cannot edit title, file, or delete)
create or replace function public.moderate_resource_visibility(
  p_resource_id uuid,
  p_hidden boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_owner() then
    raise exception 'Unauthorized: owner access required';
  end if;
  update public.resources
    set hidden_by_moderation = p_hidden,
        moderation_reason = p_reason
    where id = p_resource_id and visibility = 'shared';
end;
$$;

-- 6. Resource Reports, Feedback Tickets, Feature Voting & Immutable Audit Logs
create table if not exists public.resource_reports (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id),
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','hidden','dismissed','corrected')),
  moderation_note text,
  created_at timestamptz not null default now()
);
alter table public.resource_reports enable row level security;
create policy "Users submit reports" on public.resource_reports for insert with check (auth.uid() = reporter_id);
create policy "Owner manages reports" on public.resource_reports for all using (public.is_owner()) with check (public.is_owner());

create table if not exists public.feedback_tickets (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references auth.users(id),
  category text not null,
  subject text not null,
  description text not null,
  priority text default 'normal',
  status text not null default 'Open',
  replies_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.feedback_tickets enable row level security;
create policy "Students view/create own tickets" on public.feedback_tickets
  for select using (auth.uid() = sender_id or public.is_owner());
create policy "Students create ticket" on public.feedback_tickets
  for insert with check (auth.uid() = sender_id);
create policy "Owner replies and updates status" on public.feedback_tickets
  for update using (public.is_owner()) with check (public.is_owner());

create table if not exists public.feature_suggestions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id),
  title text not null,
  description text,
  status text not null default 'Submitted',
  dev_notes text,
  release_eta text,
  created_at timestamptz not null default now()
);
create table if not exists public.feature_votes (
  suggestion_id uuid not null references public.feature_suggestions(id) on delete cascade,
  voter_id uuid not null default auth.uid() references auth.users(id),
  primary key (suggestion_id, voter_id)
);
alter table public.feature_suggestions enable row level security;
alter table public.feature_votes enable row level security;
create policy "All read roadmap" on public.feature_suggestions for select using (true);
create policy "Users suggest" on public.feature_suggestions for insert with check (auth.uid() = author_id);
create policy "Owner updates roadmap" on public.feature_suggestions for update using (public.is_owner()) with check (public.is_owner());
create policy "Users vote once" on public.feature_votes for insert with check (auth.uid() = voter_id);
create policy "All read vote counts" on public.feature_votes for select using (true);

-- Append-Only Immutable Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null default auth.uid() references auth.users(id),
  action_type text not null,
  section text not null,
  prev_val text,
  next_val text,
  result text not null default 'Success',
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
create policy "Only owner reads audit logs" on public.audit_logs for select using (public.is_owner());
create policy "Only owner appends audit logs" on public.audit_logs for insert with check (public.is_owner() and actor_id = auth.uid());
-- Intentionally NO update or delete policies -> immutable audit trail.

-- 7. Supabase Storage Bucket Rules (run in Storage UI or SQL)
-- Create bucket 'academic-files' (private).
-- Object path convention: {uploader_id}/{resource_id}/{filename}
-- Policy SELECT: (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text)
-- Policy INSERT: same owner folder match only
-- Policy UPDATE: same owner folder match only
-- Policy DELETE: same owner folder match only
-- Even the website owner CANNOT overwrite/delete another user's storage object.
