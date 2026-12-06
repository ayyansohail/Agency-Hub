-- 012_task_email.sql — email address for a task assignee (US-07)
--
-- Email addresses live in auth.users, which the app can't read directly.
-- This returns one team member's email so the app can tell them a task
-- was assigned to them. Only an owner or manager of that agency may ask,
-- and only about an active staff member of the same agency.
--
-- Safe to run more than once.

create or replace function member_email(p_org uuid, p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.email::text
  from memberships m
  join auth.users u on u.id = m.user_id
  where m.org_id = p_org
    and m.user_id = p_user
    and m.is_active
    and m.role in ('owner', 'manager', 'employee')
    and is_admin_of(p_org);
$$;

revoke execute on function member_email(uuid, uuid) from public, anon;
grant execute on function member_email(uuid, uuid) to authenticated;
