-- ============================================================================
-- SEMESTER WALLET – Academic Intelligence
-- Migration 003: Storage Buckets & Strict Access Policies
-- ============================================================================

-- Community Academic Library bucket (public readable, auth uploads, size-limited)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'academic-resources',
  'academic-resources',
  true,
  26214400, -- 25 MB
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
    'text/plain',
    'text/x-c',
    'text/x-c++src',
    'text/x-python',
    'text/x-java-source'
  ]
) on conflict (id) do nothing;

-- Strict Private Personal Document Wallet bucket (private, owner folder prefix)
insert into storage.buckets (id, name, public, file_size_limit)
values (
  'private-wallet',
  'private-wallet',
  false,
  26214400 -- 25 MB
) on conflict (id) do nothing;

-- Profile Avatars bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
) on conflict (id) do nothing;

-- Policies for academic-resources
create policy "Academic resources public read"
  on storage.objects for select
  using (bucket_id = 'academic-resources');

create policy "Academic resources auth upload"
  on storage.objects for insert
  with check (
    bucket_id = 'academic-resources'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Academic resources owner delete"
  on storage.objects for delete
  using (
    bucket_id = 'academic-resources'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Policies for private-wallet (Strictly owner-only!)
create policy "Private wallet owner read"
  on storage.objects for select
  using (
    bucket_id = 'private-wallet'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Private wallet owner insert"
  on storage.objects for insert
  with check (
    bucket_id = 'private-wallet'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Private wallet owner update"
  on storage.objects for update
  using (
    bucket_id = 'private-wallet'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Private wallet owner delete"
  on storage.objects for delete
  using (
    bucket_id = 'private-wallet'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Policies for avatars
create policy "Avatars public read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Avatars owner write"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
