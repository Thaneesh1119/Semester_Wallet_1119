-- ============================================================
-- SEMESTER WALLET 2.0 — COMPLETE SUPABASE MIGRATION (26 TABLES)
--
-- SECURITY MODEL:
--   • ONE Website. ONE Verified Owner: thaneesh1910@gmail.com
--     + matching authorized UUID in public.app_owner.
--   • Dual-check RPC public.is_owner() verifies:
--       (1) auth.uid() = app_owner.owner_user_id
--       (2) lower(auth.jwt()->>'email') = 'thaneesh1910@gmail.com'
--       (3) email verified in auth.users (email_confirmed_at is not null)
--   • Every newly registered user ALWAYS receives role = 'STUDENT'.
--   • Strict File Ownership: even the OWNER CANNOT update, replace,
--     or delete another user's original uploaded files.
--   • Private documents and AI conversations are strictly private
--     to their owner (not readable even by the website owner).
--   • Audit logs are immutable (append-only).
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. app_owner (Single authorized owner registry — service-role write ONLY)
create table if not exists public.app_owner (
  id smallint primary key default 1 check (id = 1),
  owner_user_id uuid not null unique references auth.users(id),
  owner_email text not null check (lower(owner_email) = 'thaneesh1910@gmail.com'),
  configured_at timestamptz not null default now()
);
alter table public.app_owner enable row level security;
-- No INSERT/UPDATE/DELETE policies granted to anon or authenticated roles.

-- Dual-verified owner helper (email + verified flag + server UUID)
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.app_owner ao
    join auth.users u on u.id = ao.owner_user_id
    where ao.id = 1
      and ao.owner_user_id = auth.uid()
      and lower(ao.owner_email) = 'thaneesh1910@gmail.com'
      and lower(u.email) = 'thaneesh1910@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;

-- 2. profiles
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
  admission_year int,
  current_semester int default 1,
  program_length int default 8,
  regulation text,
  roll_number text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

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
    'STUDENT' -- NEVER allow self-assigned OWNER or first-user ownership
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create policy "Users view own profile or owner views directory" on public.profiles
  for select using (auth.uid() = id or public.is_owner());

create policy "Users update own profile without escalating role" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
    and status = (select status from public.profiles where id = auth.uid())
    and upload_restricted = (select upload_restricted from public.profiles where id = auth.uid())
  );

create policy "Owner suspends or restricts accounts without changing roles" on public.profiles
  for update using (public.is_owner())
  with check (
    public.is_owner()
    and role = (select role from public.profiles where id = profiles.id)
  );

-- 3. resources (Strict uploader ownership!)
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null default auth.uid() references auth.users(id),
  uploader_name text not null,
  title text not null,
  description text default '',
  resource_type text,
  university text,
  college text,
  regulation text,
  branch text,
  semester int,
  subject text,
  unit text,
  academic_year text,
  storage_path text,
  file_name text,
  mime_type text,
  file_size bigint default 0,
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  hidden_by_moderation boolean not null default false,
  moderation_reason text,
  is_owner_published boolean not null default false,
  downloads_count int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_resources_uploader on public.resources(uploader_id);
create index if not exists idx_resources_sem_subj on public.resources(semester, subject);
alter table public.resources enable row level security;

create policy "Read own or visible shared resources" on public.resources
  for select using (
    auth.uid() = uploader_id
    or (visibility = 'shared' and hidden_by_moderation = false and deleted_at is null)
  );

create policy "Active unrestricted users insert own resources" on public.resources
  for insert with check (
    auth.uid() = uploader_id
    and (is_owner_published = false or public.is_owner())
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.status = 'active' and p.upload_restricted = false
    )
  );

-- STRICT: Even the WEBSITE OWNER CANNOT update/rename/replace another user's original file
create policy "Only original uploader updates own resource" on public.resources
  for update using (auth.uid() = uploader_id)
  with check (
    auth.uid() = uploader_id
    and uploader_id = (select uploader_id from public.resources r where r.id = resources.id)
  );

-- STRICT: Even the WEBSITE OWNER CANNOT delete another user's original file
create policy "Only original uploader deletes own resource" on public.resources
  for delete using (auth.uid() = uploader_id);

-- Separate Owner moderation RPC (visibility flag ONLY — original file untouched)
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
    raise exception 'Unauthorized: verified owner required';
  end if;
  update public.resources
    set hidden_by_moderation = p_hidden,
        moderation_reason = p_reason
    where id = p_resource_id and visibility = 'shared';
end;
$$;

-- 4. resource_requests
create table if not exists public.resource_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references auth.users(id),
  title text not null,
  subject text not null,
  semester int,
  description text,
  upvotes int not null default 1,
  fulfilled boolean not null default false,
  fulfilled_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.resource_requests enable row level security;
create policy "Authenticated view requests" on public.resource_requests for select using (auth.role() = 'authenticated');
create policy "Users create own requests" on public.resource_requests for insert with check (auth.uid() = requester_id);
create policy "Requester or owner updates fulfillment" on public.resource_requests for update using (auth.uid() = requester_id or public.is_owner());

-- 5. resource_reports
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
create policy "Users create reports" on public.resource_reports for insert with check (auth.uid() = reporter_id);
create policy "Owner reviews reports" on public.resource_reports for select using (public.is_owner() or auth.uid() = reporter_id);
create policy "Owner updates report status" on public.resource_reports for update using (public.is_owner()) with check (public.is_owner());

-- 6. resource_ratings
create table if not exists public.resource_ratings (
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (resource_id, user_id)
);
alter table public.resource_ratings enable row level security;
create policy "Authenticated read ratings" on public.resource_ratings for select using (auth.role() = 'authenticated');
create policy "Users rate once" on public.resource_ratings for insert with check (auth.uid() = user_id);
create policy "Users update own rating" on public.resource_ratings for update using (auth.uid() = user_id);

-- 7. bookmarks (Deleting bookmark NEVER deletes original resource)
create table if not exists public.bookmarks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
alter table public.bookmarks enable row level security;
create policy "Users manage own bookmarks" on public.bookmarks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 8. personal_documents (Strictly private — NEVER readable by owner)
create table if not exists public.personal_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  folder text default 'Personal Notes',
  title text not null,
  storage_path text,
  mime_type text,
  file_size bigint default 0,
  favorite boolean default false,
  created_at timestamptz not null default now()
);
alter table public.personal_documents enable row level security;
create policy "Strictly private personal docs" on public.personal_documents for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 9. attendance (Private to student)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_name text not null,
  subject_code text,
  semester int not null default 1,
  conducted int not null default 0,
  attended int not null default 0,
  history_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.attendance enable row level security;
create policy "Users manage own attendance" on public.attendance for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 10. grades (Private to student)
create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester int not null,
  subject_name text not null,
  subject_code text,
  credits numeric(4,1) not null default 0,
  grade text,
  grade_point numeric(4,2),
  is_backlog boolean default false,
  updated_at timestamptz not null default now()
);
alter table public.grades enable row level security;
create policy "Users manage own grades" on public.grades for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 11. assignments (Private to student)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  subject text,
  semester int,
  due_date date,
  priority text default 'Medium',
  status text default 'pending',
  notes text,
  created_at timestamptz not null default now()
);
alter table public.assignments enable row level security;
create policy "Users manage own assignments" on public.assignments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 12. projects & 13. project_members
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  course text,
  deadline date,
  progress int default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now()
);
create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  member_user_id uuid references auth.users(id),
  member_name text not null,
  role text,
  task text,
  rating numeric(3,1) check (rating between 0 and 10),
  dispute_note text
);
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
create policy "Project creator manages project" on public.projects for all using (auth.uid() = creator_id) with check (auth.uid() = creator_id);
create policy "Project creator manages members" on public.project_members for all using (
  exists (select 1 from public.projects p where p.id = project_members.project_id and p.creator_id = auth.uid())
);

-- 14. calendar_events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  category text not null,
  event_date date not null,
  event_time text,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.calendar_events enable row level security;
create policy "Users manage own events" on public.calendar_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 15. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text default 'info',
  read boolean default false,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create policy "Users manage own notifications" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 16. announcements (Public read published; Owner write)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  link text,
  priority text default 'normal' check (priority in ('normal','important','urgent')),
  pinned boolean default false,
  show_banner boolean default false,
  audience text default 'all',
  status text default 'draft' check (status in ('draft','scheduled','published','archived')),
  publish_at timestamptz,
  expires_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy "Anyone reads published announcements" on public.announcements for select using (status = 'published' or public.is_owner());
create policy "Only verified owner writes announcements" on public.announcements for all using (public.is_owner()) with check (public.is_owner());

-- 17. feedback
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  ticket_id text unique not null,
  sender_id uuid not null default auth.uid() references auth.users(id),
  category text not null,
  subject text not null,
  description text not null,
  priority text default 'normal',
  status text default 'Open',
  replies_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "Users view own tickets or owner views all" on public.feedback for select using (auth.uid() = sender_id or public.is_owner());
create policy "Users submit tickets" on public.feedback for insert with check (auth.uid() = sender_id);
create policy "Owner updates tickets" on public.feedback for update using (public.is_owner()) with check (public.is_owner());

-- 18. feature_suggestions & 19. feature_votes
create table if not exists public.feature_suggestions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id),
  title text not null,
  description text,
  status text default 'Submitted',
  dev_notes text,
  release_eta text,
  created_at timestamptz not null default now()
);
create table if not exists public.feature_votes (
  suggestion_id uuid not null references public.feature_suggestions(id) on delete cascade,
  voter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (suggestion_id, voter_id)
);
alter table public.feature_suggestions enable row level security;
alter table public.feature_votes enable row level security;
create policy "Anyone views roadmap" on public.feature_suggestions for select using (true);
create policy "Users suggest features" on public.feature_suggestions for insert with check (auth.uid() = author_id);
create policy "Only owner updates roadmap" on public.feature_suggestions for update using (public.is_owner()) with check (public.is_owner());
create policy "Anyone reads votes" on public.feature_votes for select using (true);
create policy "One vote per user" on public.feature_votes for insert with check (auth.uid() = voter_id);

-- 20. ai_conversations & 21. ai_messages (Strictly private — NEVER readable by owner)
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'New Study Session',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
create policy "Strictly private AI chats" on public.ai_conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Strictly private AI messages" on public.ai_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 22. website_settings (Public read published; Owner write)
create table if not exists public.website_settings (
  id smallint primary key default 1 check (id = 1),
  version int not null default 1,
  published_json jsonb not null default '{}'::jsonb,
  maintenance_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.website_settings enable row level security;
create policy "Public reads published settings" on public.website_settings for select using (true);
create policy "Only verified owner writes settings" on public.website_settings for all using (public.is_owner()) with check (public.is_owner());

-- 23. website_drafts (Owner ONLY)
create table if not exists public.website_drafts (
  id smallint primary key default 1 check (id = 1),
  base_version int not null default 1,
  draft_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.website_drafts enable row level security;
create policy "Only owner accesses drafts" on public.website_drafts for all using (public.is_owner()) with check (public.is_owner());

-- 24. website_versions (Owner Time Machine)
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
create policy "Only owner manages versions" on public.website_versions for all using (public.is_owner()) with check (public.is_owner());

-- 25. feature_settings (Public read; Owner write)
create table if not exists public.feature_settings (
  feature_key text primary key,
  display_name text not null,
  nav_route text,
  status text not null default 'Enabled',
  description text,
  maintenance_message text,
  schedule_note text,
  hidden_from_nav boolean default false,
  sort_order int default 0,
  updated_at timestamptz not null default now()
);
alter table public.feature_settings enable row level security;
create policy "Public reads feature settings" on public.feature_settings for select using (true);
create policy "Only owner edits feature settings" on public.feature_settings for all using (public.is_owner()) with check (public.is_owner());

-- 26. administrative_logs (Immutable append-only audit trail)
create table if not exists public.administrative_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action_type text not null,
  section text not null,
  prev_val text,
  next_val text,
  result text not null default 'Success',
  created_at timestamptz not null default now()
);
alter table public.administrative_logs enable row level security;
create policy "Only owner reads admin logs" on public.administrative_logs for select using (public.is_owner());
create policy "Only owner appends admin logs" on public.administrative_logs for insert with check (public.is_owner() and actor_id = auth.uid());
-- Intentionally NO UPDATE or DELETE policies -> immutable history.

-- Enable Realtime on public website synchronization tables
alter publication supabase_realtime add table public.website_settings;
alter publication supabase_realtime add table public.feature_settings;
alter publication supabase_realtime add table public.announcements;

-- ============================================================
-- STORAGE BUCKET & STRICT OWNERSHIP POLICIES (academic-files)
-- Create private bucket 'academic-files' in Storage UI first,
-- then run these policies in SQL Editor.
-- Convention: {uploader_id}/{resource_id}/{filename}
-- ============================================================
/*
insert into storage.buckets (id, name, public)
values ('academic-files', 'academic-files', false)
on conflict (id) do nothing;

create policy "Uploader uploads to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Uploader reads own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Uploader updates own folder only" on storage.objects
  for update to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Uploader deletes own folder only" on storage.objects
  for delete to authenticated
  using (bucket_id = 'academic-files' and (storage.foldername(name))[1] = auth.uid()::text);
*/
