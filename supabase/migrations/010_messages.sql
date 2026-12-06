-- 010_messages.sql — tighter rules for project messages (US-18, BR-02)
--
-- The app already stops clients from posting internal messages. These
-- policies make the database refuse it too, for anyone calling the API
-- directly:
--   * a message's org_id must be the project's own agency
--   * only agency staff may post or mark a message internal
--   * editing a message can't change its project, agency or visibility
--
-- Safe to run more than once.

drop policy if exists messages_insert on messages;
create policy messages_insert on messages for insert with check (
  author_id = (select auth.uid())
  and project_id in (select my_project_ids())
  and org_id = (select p.org_id from projects p where p.id = project_id)
  and (not internal_only or is_staff(org_id))
);

drop policy if exists messages_update on messages;
create policy messages_update on messages for update
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and project_id in (select my_project_ids())
    and org_id = (select p.org_id from projects p where p.id = project_id)
    and (not internal_only or is_staff(org_id))
  );
