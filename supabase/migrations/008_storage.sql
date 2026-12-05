-- ============================================================
-- 008_storage.sql — deliverable files (US-12, US-13, US-20)
--
-- SRS: FR-DEL-01, FR-DEL-02, FR-DEL-06, D-06, NFR-SEC-04
--
-- 1. A private storage bucket for deliverable files
-- 2. Who may read, upload and delete files in it
-- 3. Two functions that return email addresses for notifications,
--    since auth.users (where emails live) isn't readable from the app
--
-- Safe to run more than once.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Bucket
--
-- Private: files are only reachable through short-lived signed links the
-- app creates (15 minutes, NFR-SEC-04). 25 MB per file (D-06); the 100 MB
-- per version total is checked by the app. Types must match
-- ALLOWED_TYPES in lib/storage.ts.
--
-- Path inside the bucket:  <org_id>/<deliverable_id>/<upload_id>/<file>
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'deliverables',
  'deliverables',
  false,
  26214400,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml',
    'application/pdf',
    'video/mp4', 'video/quicktime', 'video/webm',
    'application/zip', 'application/x-zip-compressed',
    'image/vnd.adobe.photoshop', 'application/postscript'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;


-- ------------------------------------------------------------
-- 2. Access rules on the files
--
-- Read: only files that belong to a version row the user can already
-- see. version_files has its own RLS — other agencies never, clients only
-- for submitted versions of their projects, never drafts (FR-DEL-06) — so
-- the file rule simply follows it.
--
-- Upload and delete: staff of the agency named by the first folder.
-- ------------------------------------------------------------
drop policy if exists "deliverables: read through version_files" on storage.objects;
create policy "deliverables: read through version_files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'deliverables'
    and exists (
      select 1 from public.version_files vf
      where vf.storage_path = storage.objects.name
    )
  );

drop policy if exists "deliverables: staff upload" on storage.objects;
create policy "deliverables: staff upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'deliverables'
    and public.is_staff(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "deliverables: staff delete" on storage.objects;
create policy "deliverables: staff delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'deliverables'
    and public.is_staff(((storage.foldername(name))[1])::uuid)
  );


-- ------------------------------------------------------------
-- 3. Email addresses for notifications (US-20)
-- ------------------------------------------------------------

-- Clients on a project, emailed when a version is sent for review.
-- Staff of that agency only.
create or replace function project_client_emails(p_project uuid)
returns table (email text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct u.email::text
  from projects p
  join project_members pm on pm.project_id = p.id
  join memberships m
    on m.org_id = p.org_id and m.user_id = pm.user_id
   and m.is_active and m.role = 'client'
  join auth.users u on u.id = pm.user_id
  where p.id = p_project
    and is_staff(p.org_id);
$$;

-- The agency people to tell when a client approves or asks for changes:
-- whoever submitted the version, plus the owners and managers. Callable
-- by staff of that agency or a client on that project.
create or replace function version_agency_emails(p_version uuid)
returns table (email text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct u.email::text
  from deliverable_versions v
  join deliverables d on d.id = v.deliverable_id
  join memberships m on m.org_id = d.org_id and m.is_active
  join auth.users u on u.id = m.user_id
  where v.id = p_version
    and (m.user_id = v.submitted_by or m.role in ('owner', 'manager'))
    and (is_staff(d.org_id) or is_client_on(d.project_id));
$$;

revoke execute on function project_client_emails(uuid) from public, anon;
revoke execute on function version_agency_emails(uuid) from public, anon;
grant execute on function project_client_emails(uuid) to authenticated;
grant execute on function version_agency_emails(uuid) to authenticated;

commit;
