-- ============================================================
-- 009_review.sql — client approves or requests changes (US-14/15/16)
--
-- SRS: FR-DEL-07, FR-DEL-08, BR-05
--
-- 1. review_version(): the only way a version gets approved or sent back,
--    so the decision and the version's state always change together
-- 2. Clients can no longer edit a version row directly — before this, the
--    versions_update policy let a client change any column of a version
--    on their project
--
-- Safe to run more than once.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Record a review decision
--
-- Allowed for a client on the project, or an owner/manager of the agency
-- (recording a decision given by phone, say). Only a version that is
-- currently waiting for review can be decided, so an approval always
-- applies to that exact version (FR-DEL-07). Asking for changes needs a
-- note (FR-DEL-08) — the approvals table enforces that too.
--   await supabase.rpc('review_version', { p_version, p_decision: 'approved', p_note })
-- ------------------------------------------------------------
create or replace function review_version(
  p_version  uuid,
  p_decision review_decision,
  p_note     text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row  record;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Sign in to review this' using errcode = '42501';
  end if;

  select v.id, v.approval_status, v.org_id, d.project_id
    into v_row
  from deliverable_versions v
  join deliverables d on d.id = v.deliverable_id
  where v.id = p_version
  for update of v;

  if not found then
    raise exception 'That version was not found' using errcode = '22023';
  end if;

  if not (is_client_on(v_row.project_id) or is_admin_of(v_row.org_id)) then
    raise exception 'Only the client on this project can review it' using errcode = '42501';
  end if;

  if v_row.approval_status <> 'submitted' then
    raise exception 'This version is no longer waiting for review' using errcode = '22023';
  end if;

  if p_decision = 'changes_requested' and v_note is null then
    raise exception 'Please say what needs to change' using errcode = '22023';
  end if;

  insert into approvals (org_id, version_id, actor_id, decision, note)
  values (v_row.org_id, p_version, auth.uid(), p_decision, v_note);

  update deliverable_versions
     set approval_status = case
           when p_decision = 'approved' then 'approved'::approval_status
           else 'changes_requested'::approval_status
         end
   where id = p_version;
end;
$$;

revoke execute on function review_version(uuid, review_decision, text) from public, anon;
grant execute on function review_version(uuid, review_decision, text) to authenticated;


-- ------------------------------------------------------------
-- 2. Only staff edit version rows directly
-- ------------------------------------------------------------
drop policy if exists versions_update on deliverable_versions;
create policy versions_update on deliverable_versions for update
  using (is_staff(org_id))
  with check (is_staff(org_id));

commit;
