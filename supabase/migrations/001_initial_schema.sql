-- ============================================================================
-- SEMESTER WALLET – Academic Intelligence
-- Migration 001: Complete Relational Schema (38+ tables)
-- PostgreSQL / Supabase
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- Shared updated_at trigger
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- User role enum
do $$ begin
  create type public.user_role as enum (
    'student', 'contributor', 'moderator', 'college_admin', 'platform_admin'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.resource_category as enum (
    'handwritten_notes', 'digital_notes', 'textbook', 'faculty_material',
    'presentation', 'previous_paper', 'important_questions', 'assignment',
    'formula_sheet', 'revision_notes', 'lab_manual', 'programming_code',
    'viva_questions', 'syllabus', 'reference_material'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lab_status as enum (
    'not_started', 'observation_completed', 'record_written',
    'submitted', 'signed', 'pending_correction'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 1. INSTITUTIONAL HIERARCHY
-- ---------------------------------------------------------------------------
create table if not exists public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text,
  country text default 'India',
  website text,
  grading_system jsonb default '{"scale":10,"grades":[{"label":"O","points":10,"min":90},{"label":"A+","points":9,"min":80},{"label":"A","points":8,"min":70},{"label":"B+","points":7,"min":60},{"label":"B","points":6,"min":50},{"label":"C","points":5,"min":40},{"label":"F","points":0,"min":0}]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  university_id uuid references public.universities(id) on delete cascade,
  name text not null,
  code text,
  city text,
  state text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (university_id, name)
);

create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_code text not null,
  total_semesters int not null default 8 check (total_semesters between 2 and 12),
  created_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid references public.programmes(id) on delete cascade,
  name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  unique (programme_id, code)
);

create table if not exists public.regulations (
  id uuid primary key default gen_random_uuid(),
  university_id uuid references public.universities(id) on delete cascade,
  code text not null,
  year_start int not null,
  year_end int,
  notes text,
  created_at timestamptz not null default now(),
  unique (university_id, code)
);

-- ---------------------------------------------------------------------------
-- 2. USER PROFILES & SETTINGS
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  role public.user_role not null default 'student',
  university_id uuid references public.universities(id) on delete set null,
  university_name text,
  college_id uuid references public.colleges(id) on delete set null,
  college_name text,
  programme_id uuid references public.programmes(id) on delete set null,
  degree_name text,
  branch_id uuid references public.branches(id) on delete set null,
  branch_name text,
  regulation_id uuid references public.regulations(id) on delete set null,
  regulation_code text,
  admission_year int,
  current_semester int not null default 1 check (current_semester between 1 and 12),
  total_semesters int not null default 8 check (total_semesters between 2 and 12),
  student_id_number text,
  onboarding_completed boolean not null default false,
  contribution_points int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  cinematic_animations boolean not null default true,
  web_cursor_enabled boolean not null default false,
  remember_me_default boolean not null default true,
  min_attendance_percent numeric(5,2) not null default 75.00 check (min_attendance_percent between 0 and 100),
  ai_response_length text not null default 'balanced' check (ai_response_length in ('concise', 'balanced', 'detailed')),
  ai_learning_level text not null default 'intermediate' check (ai_learning_level in ('beginner', 'intermediate', 'advanced')),
  ai_privacy_consent boolean not null default false,
  browser_notifications boolean not null default false,
  show_on_leaderboard boolean not null default true,
  custom_glove_art_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.active_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_label text not null,
  user_agent text,
  persistent boolean not null default true,
  last_active_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. ACADEMIC STRUCTURE
-- ---------------------------------------------------------------------------
create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  number int not null check (number between 1 and 12),
  label text not null,
  academic_year text,
  sgpa numeric(4,2),
  completion_status text not null default 'upcoming' check (completion_status in ('completed', 'active', 'upcoming')),
  progress_percent int not null default 0 check (progress_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  semester_id uuid references public.semesters(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  regulation_id uuid references public.regulations(id) on delete set null,
  semester_number int not null check (semester_number between 1 and 12),
  code text,
  name text not null,
  credits numeric(3,1) not null default 3.0 check (credits >= 0),
  is_lab boolean not null default false,
  professor_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  number int not null check (number between 1 and 12),
  title text not null,
  syllabus_text text,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (subject_id, number)
);

-- ---------------------------------------------------------------------------
-- 4. ACADEMIC LIBRARY, COMMUNITY UPLOADS & ACADEMIC INHERITANCE
-- ---------------------------------------------------------------------------
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid references public.profiles(id) on delete set null,
  university_id uuid references public.universities(id) on delete set null,
  university_name text,
  college_id uuid references public.colleges(id) on delete set null,
  college_name text,
  regulation_id uuid references public.regulations(id) on delete set null,
  regulation_code text,
  branch_id uuid references public.branches(id) on delete set null,
  branch_name text,
  semester_number int not null check (semester_number between 1 and 12),
  subject_id uuid references public.subjects(id) on delete set null,
  subject_name text not null,
  unit_number int,
  academic_year text,
  batch_year int,
  title text not null,
  description text,
  category public.resource_category not null default 'digital_notes',
  file_path text not null,
  file_name text not null,
  file_type text not null,
  file_size_bytes bigint not null default 0,
  sha256_hash text,
  extracted_text text,
  tags text[] default '{}',
  is_inheritance boolean not null default false,
  is_outdated boolean not null default false,
  replacement_resource_id uuid references public.resources(id) on delete set null,
  is_verified boolean not null default false,
  verified_by uuid references public.profiles(id) on delete set null,
  is_withdrawn boolean not null default false,
  moderation_status text not null default 'approved' check (moderation_status in ('pending', 'approved', 'flagged', 'removed')),
  downloads_count int not null default 0,
  views_count int not null default 0,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  helpful_count int not null default 0,
  unhelpful_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resources_search on public.resources using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(subject_name,'') || ' ' || coalesce(description,'') || ' ' || coalesce(extracted_text,'')));
create index if not exists idx_resources_filters on public.resources (semester_number, regulation_code, category, moderation_status);
create index if not exists idx_resources_sha256 on public.resources (sha256_hash);

create table if not exists public.resource_versions (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  version_number int not null,
  file_path text not null,
  file_name text not null,
  file_size_bytes bigint not null default 0,
  change_note text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (resource_id, version_number)
);

create table if not exists public.resource_ratings (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stars int check (stars between 1 and 5),
  helpful boolean,
  review text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (resource_id, user_id)
);

create table if not exists public.resource_comments (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.resource_comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.resource_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  subject_name text not null,
  semester_number int not null check (semester_number between 1 and 12),
  branch_name text,
  regulation_code text,
  category public.resource_category not null default 'digital_notes',
  description text,
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed')),
  upvotes_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.request_responses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.resource_requests(id) on delete cascade,
  responder_id uuid not null references public.profiles(id) on delete cascade,
  resource_id uuid references public.resources(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  last_page int default 1,
  last_opened_at timestamptz default now(),
  created_at timestamptz not null default now(),
  unique (user_id, resource_id)
);

-- ---------------------------------------------------------------------------
-- 5. PERSONAL PRIVATE DOCUMENT WALLET
-- ---------------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null,
  color text default '#790B13',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.private_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  title text not null,
  doc_type text not null default 'certificate',
  file_path text not null,
  file_name text not null,
  file_type text not null,
  file_size_bytes bigint not null default 0,
  is_favourite boolean not null default false,
  share_token text unique,
  share_expires_at timestamptz,
  share_permission text default 'none' check (share_permission in ('none', 'view', 'download')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. ATTENDANCE, GRADES, ASSIGNMENTS, EXAMS & CALENDAR
-- ---------------------------------------------------------------------------
create table if not exists public.attendance_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  name text not null,
  code text,
  semester_number int not null default 1,
  total_classes int not null default 0 check (total_classes >= 0),
  attended_classes int not null default 0 check (attended_classes >= 0),
  min_target_percent numeric(5,2) not null default 75.00,
  weekly_schedule jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  attendance_subject_id uuid not null references public.attendance_subjects(id) on delete cascade,
  class_date date not null,
  status text not null check (status in ('present', 'absent', 'cancelled')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  semester_number int not null check (semester_number between 1 and 12),
  subject_name text not null,
  subject_code text,
  credits numeric(3,1) not null check (credits > 0),
  grade_label text not null,
  grade_points numeric(4,2) not null check (grade_points >= 0),
  is_backlog boolean not null default false,
  backlog_cleared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_name text not null,
  semester_number int not null default 1,
  title text not null,
  description text,
  due_date timestamptz,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'submitted', 'graded')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.examinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_name text not null,
  semester_number int not null default 1,
  exam_type text not null default 'end_semester',
  exam_date timestamptz not null,
  venue text,
  syllabus_topics jsonb default '[]'::jsonb,
  completed_topics jsonb default '[]'::jsonb,
  hours_per_day numeric(4,2) default 2.0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  event_type text not null default 'reminder' check (event_type in (
    'class', 'exam', 'assignment', 'lab', 'project_review',
    'workshop', 'hackathon', 'competition', 'internship', 'holiday', 'reminder'
  )),
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  location text,
  completed boolean not null default false,
  recurrence text default 'none',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. DIGITAL LAB WALLET
-- ---------------------------------------------------------------------------
create table if not exists public.lab_experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  semester_number int not null default 1,
  lab_name text not null,
  experiment_number int not null,
  title text not null,
  aim text,
  apparatus text,
  theory text,
  circuit_diagram_url text,
  observation_table jsonb default '[]'::jsonb,
  calculations text,
  procedure text,
  code_language text,
  code_snippet text,
  sample_output text,
  result text,
  viva_questions jsonb default '[]'::jsonb,
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lab_progress (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null references public.lab_experiments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.lab_status not null default 'not_started',
  remarks text,
  updated_at timestamptz not null default now(),
  unique (experiment_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 8. PROJECTS & TEAM MANAGEMENT
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  semester_number int not null default 1,
  subject_name text,
  project_type text not null default 'group' check (project_type in ('individual', 'group')),
  deadline date,
  status text not null default 'active' check (status in ('planning', 'active', 'review', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  member_name text not null,
  member_email text,
  role_title text default 'Member',
  peer_rating numeric(4,2) check (peer_rating between 0 and 10),
  rating_explanation text,
  dispute_note text,
  dispute_status text default 'none' check (dispute_status in ('none', 'open', 'resolved')),
  joined_at timestamptz not null default now()
);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  assignee_member_id uuid references public.project_members(id) on delete set null,
  title text not null,
  description text,
  due_date date,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  evidence_url text,
  evidence_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 9. CONTRIBUTIONS, BADGES & NOTIFICATIONS
-- ---------------------------------------------------------------------------
create table if not exists public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  resource_id uuid references public.resources(id) on delete set null,
  action_type text not null,
  points int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  criteria text not null,
  icon text not null default 'award'
);

create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique (user_id, badge_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'system',
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 10. SEMESTER AI CONVERSATIONS & MESSAGES
-- ---------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New Study Session',
  group_label text default 'General',
  mode text not null default 'chat' check (mode in ('chat', 'explain', 'code', 'math', 'exam_answer', 'viva', 'compare')),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  attachments jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 11. REPORTS, MODERATION, ANNOUNCEMENTS & FEEDBACK
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  resource_id uuid references public.resources(id) on delete cascade,
  reason text not null check (reason in ('incorrect_material', 'copyright', 'spam', 'outdated', 'broken_file', 'other')),
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.moderation_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text not null,
  target_id uuid,
  reason text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  college_id uuid references public.colleges(id) on delete cascade,
  title text not null,
  body text not null,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  category text not null check (category in ('bug', 'feature', 'material_request', 'incorrect_info', 'broken_doc', 'usability')),
  title text not null,
  description text not null,
  page_path text,
  status text not null default 'received',
  created_at timestamptz not null default now()
);

-- Seed core recognition badges
insert into public.badges (slug, name, description, criteria, icon) values
  ('first-contributor', 'First Contributor', 'Shared your first verified academic resource with the community.', 'Upload 1 approved resource', 'sparkles'),
  ('knowledge-sharer', 'Knowledge Sharer', 'Consistently empowers peers with notes and revision packs.', 'Upload 5 approved resources', 'book-open'),
  ('subject-specialist', 'Subject Specialist', 'Earned top ratings across a specific subject.', 'Average rating >= 4.5 on 3+ resources', 'graduation-cap'),
  ('laboratory-expert', 'Laboratory Expert', 'Published complete lab records, diagrams, or viva prep.', 'Upload 3 lab manuals or records', 'flask-conical'),
  ('senior-mentor', 'Senior Mentor', 'Contributed Academic Inheritance archives for junior batches.', 'Share 3 batch inheritance resources', 'shield-check'),
  ('semester-hero', 'Semester Hero', 'Fulfilled multiple student resource requests.', 'Fulfill 3 community requests', 'trophy'),
  ('academic-legacy', 'Academic Legacy', 'Left a lasting verified archive across graduation.', '10+ verified resources and 50+ helpful votes', 'crown')
on conflict (slug) do nothing;

-- Attach updated_at triggers
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'universities','colleges','profiles','user_settings','semesters','subjects',
    'resources','resource_ratings','resource_comments','resource_requests',
    'folders','private_documents','attendance_subjects','grades','assignments',
    'examinations','calendar_events','lab_experiments','projects','project_tasks',
    'ai_conversations','reports'
  ] loop
    execute format(
      'drop trigger if exists trg_%I_updated_at on public.%I; create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at();',
      tbl, tbl, tbl, tbl
    );
  end loop;
end $$;

-- Automatically provision profile & user_settings on auth signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
