-- 014_activity_triggers.sql  (US-19)
--
-- Records project events into activity_log automatically, so no server
-- action has to remember to do it.
--
--   tasks                -> task_created, task_status_changed, task_archived
--   deliverable_versions -> version_added, version_sent_for_review,
--                           version_approved, version_changes_requested
--
-- Safe to run twice (create or replace / drop trigger if exists).
-- The functions are SECURITY DEFINER so the log is written even though
-- people have no permission to insert into activity_log themselves.
-- Events are recorded from now on; older history is not back-filled.

-- ---------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------
create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log
      (org_id, project_id, actor_id, verb, entity_type, entity_id, meta, client_visible)
    values
      (new.org_id, new.project_id, auth.uid(), 'task_created', 'task', new.id,
       jsonb_build_object('title', new.title), coalesce(new.client_visible, false));

  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      insert into public.activity_log
        (org_id, project_id, actor_id, verb, entity_type, entity_id, meta, client_visible)
      values
        (new.org_id, new.project_id, auth.uid(), 'task_status_changed', 'task', new.id,
         jsonb_build_object(
           'title', new.title,
           'from', old.status::text,
           'to', new.status::text
         ),
         coalesce(new.client_visible, false));
    end if;

    if new.is_archived and not old.is_archived then
      insert into public.activity_log
        (org_id, project_id, actor_id, verb, entity_type, entity_id, meta, client_visible)
      values
        (new.org_id, new.project_id, auth.uid(), 'task_archived', 'task', new.id,
         jsonb_build_object('title', new.title), false);
    end if;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_log_task_activity on public.tasks;
create trigger trg_log_task_activity
  after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- ---------------------------------------------------------------
-- Deliverable versions
-- ---------------------------------------------------------------
create or replace function public.log_version_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project uuid;
  v_title   text;
  v_verb    text;
begin
  select d.project_id, d.title
    into v_project, v_title
    from public.deliverables d
   where d.id = new.deliverable_id;

  if v_project is null then
    return null;
  end if;

  if tg_op = 'INSERT' then
    v_verb := 'version_added';
  elsif new.approval_status is distinct from old.approval_status then
    v_verb := case new.approval_status::text
      when 'submitted'         then 'version_sent_for_review'
      when 'approved'          then 'version_approved'
      when 'changes_requested' then 'version_changes_requested'
      else null
    end;
  end if;

  if v_verb is not null then
    insert into public.activity_log
      (org_id, project_id, actor_id, verb, entity_type, entity_id, meta, client_visible)
    values
      (new.org_id, v_project, auth.uid(), v_verb, 'deliverable_version', new.id,
       jsonb_build_object('title', v_title, 'version_no', new.version_no),
       v_verb <> 'version_added');   -- drafts stay internal
  end if;

  return null;
end;
$$;

drop trigger if exists trg_log_version_activity on public.deliverable_versions;
create trigger trg_log_version_activity
  after insert or update on public.deliverable_versions
  for each row execute function public.log_version_activity();
