-- ============================================================================
-- SEMESTER WALLET – Academic Intelligence
-- Migration 002: Strict Row Level Security (RLS) Policies
-- ============================================================================

-- Helper role check function
create or replace function public.has_role(required public.user_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = any(required)
  );
$$;

-- Enable RLS on ALL tables
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'universities','colleges','programmes','branches','regulations',
    'profiles','user_settings','active_sessions','semesters','subjects','units',
    'resources','resource_versions','resource_ratings','resource_comments',
    'resource_requests','request_responses','bookmarks','folders',
    'private_documents','attendance_subjects','attendance_records','grades',
    'assignments','examinations','calendar_events','lab_experiments','lab_progress',
    'projects','project_members','project_tasks','contributions','badges',
    'user_badges','notifications','ai_conversations','ai_messages','reports',
    'moderation_logs','announcements','feedback_entries'
  ] loop
    execute format('alter table public.%I enable row level security;', tbl);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Institutional Reference Tables (public read, admin write)
-- ---------------------------------------------------------------------------
create policy "Catalog read" on public.universities for select using (true);
create policy "Catalog admin write" on public.universities for all
  using (public.has_role(array['college_admin','platform_admin']::public.user_role[]));

create policy "Colleges read" on public.colleges for select using (true);
create policy "Colleges admin write" on public.colleges for all
  using (public.has_role(array['college_admin','platform_admin']::public.user_role[]));

create policy "Programmes read" on public.programmes for select using (true);
create policy "Programmes admin write" on public.programmes for all
  using (public.has_role(array['platform_admin']::public.user_role[]));

create policy "Branches read" on public.branches for select using (true);
create policy "Branches admin write" on public.branches for all
  using (public.has_role(array['college_admin','platform_admin']::public.user_role[]));

create policy "Regulations read" on public.regulations for select using (true);
create policy "Regulations admin write" on public.regulations for all
  using (public.has_role(array['college_admin','platform_admin']::public.user_role[]));

create policy "Badges read" on public.badges for select using (true);
create policy "Announcements read" on public.announcements for select using (published = true or public.has_role(array['college_admin','platform_admin']::public.user_role[]));
create policy "Announcements admin write" on public.announcements for all
  using (public.has_role(array['college_admin','platform_admin']::public.user_role[]));

-- ---------------------------------------------------------------------------
-- Profiles, Settings, Sessions (strict self + limited admin visibility)
-- ---------------------------------------------------------------------------
create policy "Profile self read" on public.profiles for select
  using (auth.uid() = id or public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));
create policy "Profile self update" on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));
create policy "Profile admin update role" on public.profiles for update
  using (public.has_role(array['platform_admin']::public.user_role[]));

create policy "Settings self only" on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Sessions self only" on public.active_sessions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- STRICT PRIVATE PERSONAL DATA (Owner ONLY — Admins CANNOT read!)
-- ---------------------------------------------------------------------------
create policy "Folders owner only" on public.folders for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Private docs owner only" on public.private_documents for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "AI conversations owner only" on public.ai_conversations for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "AI messages owner only" on public.ai_messages for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Semesters owner only" on public.semesters for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Subjects owner only" on public.subjects for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Units owner only" on public.units for all
  using (exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()));

create policy "Attendance subjects owner only" on public.attendance_subjects for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Attendance records owner only" on public.attendance_records for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Grades owner only" on public.grades for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Assignments owner only" on public.assignments for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Exams owner only" on public.examinations for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Calendar owner only" on public.calendar_events for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Lab experiments owner only" on public.lab_experiments for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Lab progress owner only" on public.lab_progress for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Bookmarks owner only" on public.bookmarks for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Notifications owner only" on public.notifications for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Community Academic Library & Inheritance
-- ---------------------------------------------------------------------------
create policy "Resources read approved" on public.resources for select
  using (
    (moderation_status = 'approved' and is_withdrawn = false)
    or uploader_id = auth.uid()
    or public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[])
  );
create policy "Resources insert authenticated" on public.resources for insert
  with check (auth.uid() = uploader_id);
create policy "Resources update owner or mod" on public.resources for update
  using (uploader_id = auth.uid() or public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));
create policy "Resources delete owner or admin" on public.resources for delete
  using (uploader_id = auth.uid() or public.has_role(array['platform_admin']::public.user_role[]));

create policy "Versions read" on public.resource_versions for select using (true);
create policy "Versions insert" on public.resource_versions for insert with check (auth.uid() = uploaded_by);

create policy "Ratings read" on public.resource_ratings for select using (true);
create policy "Ratings self write" on public.resource_ratings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Comments read" on public.resource_comments for select using (true);
create policy "Comments insert" on public.resource_comments for insert with check (auth.uid() = user_id);
create policy "Comments self update delete" on public.resource_comments for update using (auth.uid() = user_id);
create policy "Comments self delete" on public.resource_comments for delete
  using (auth.uid() = user_id or public.has_role(array['moderator','platform_admin']::public.user_role[]));

create policy "Requests read" on public.resource_requests for select using (true);
create policy "Requests insert" on public.resource_requests for insert with check (auth.uid() = requester_id);
create policy "Requests update" on public.resource_requests for update
  using (auth.uid() = requester_id or public.has_role(array['moderator','platform_admin']::public.user_role[]));

create policy "Request responses read" on public.request_responses for select using (true);
create policy "Request responses insert" on public.request_responses for insert with check (auth.uid() = responder_id);

-- ---------------------------------------------------------------------------
-- Projects (Owner & Team Members)
-- ---------------------------------------------------------------------------
create policy "Projects member read" on public.projects for select
  using (
    owner_id = auth.uid()
    or exists (select 1 from public.project_members pm where pm.project_id = id and pm.user_id = auth.uid())
  );
create policy "Projects owner write" on public.projects for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "Project members read" on public.project_members for select
  using (exists (select 1 from public.projects p where p.id = project_id and (p.owner_id = auth.uid() or exists (select 1 from public.project_members pm where pm.project_id = p.id and pm.user_id = auth.uid()))));
create policy "Project members owner write" on public.project_members for all
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

create policy "Project tasks access" on public.project_tasks for all
  using (exists (select 1 from public.projects p where p.id = project_id and (p.owner_id = auth.uid() or exists (select 1 from public.project_members pm where pm.project_id = p.id and pm.user_id = auth.uid()))));

-- ---------------------------------------------------------------------------
-- Contributions, Reports, Moderation Logs & Feedback
-- ---------------------------------------------------------------------------
create policy "Contributions read" on public.contributions for select using (true);
create policy "Contributions insert self" on public.contributions for insert with check (auth.uid() = user_id);
create policy "User badges read" on public.user_badges for select using (true);

create policy "Reports insert authenticated" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "Reports read self or mod" on public.reports for select
  using (auth.uid() = reporter_id or public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));
create policy "Reports update mod" on public.reports for update
  using (public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));

create policy "Mod logs mod read" on public.moderation_logs for select
  using (public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));
create policy "Mod logs insert mod" on public.moderation_logs for insert
  with check (public.has_role(array['moderator','college_admin','platform_admin']::public.user_role[]));

create policy "Feedback insert" on public.feedback_entries for insert with check (true);
create policy "Feedback read self or admin" on public.feedback_entries for select
  using (auth.uid() = user_id or public.has_role(array['platform_admin','college_admin']::public.user_role[]));
