-- 013_digest.sql — daily digest and deadline reminders (US-20, FR-COM-04/05/06)
--
-- Once each morning a scheduled job (app/api/cron/daily-digest) asks the
-- database who needs which email. That job runs without a signed-in user,
-- so instead of a login it proves itself with a secret password that only
-- the database and Vercel know.
--
--   app_secrets          private table holding that password. RLS is on
--                        and there are no policies, so the API can never
--                        read it; only the function below can.
--   daily_digest_data()  one row per active membership: email, name,
--                        agency, role, whether the digest is on, and four
--                        lists (due within 24 h, overdue, waiting on
--                        clients, waiting for your review).
--
-- Safe to run more than once. The last statement shows the password:
-- copy it into CRON_SECRET (your .env.local and Vercel).

create table if not exists app_secrets (
  name  text primary key,
  value text not null
);
alter table app_secrets enable row level security;
revoke all on app_secrets from anon, authenticated;

-- A random 64-character password, made once and kept on re-runs.
insert into app_secrets (name, value)
values (
  'cron',
  replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
)
on conflict (name) do nothing;

create or replace function daily_digest_data(p_secret text)
returns table (
  email              text,
  full_name          text,
  org_name           text,
  member_role        text,
  digest_enabled     boolean,
  due_soon           jsonb,
  overdue            jsonb,
  waiting_on_clients jsonb,
  waiting_for_you    jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  if p_secret is null
     or not exists (select 1 from app_secrets s where s.name = 'cron' and s.value = p_secret)
  then
    raise exception 'not allowed';
  end if;

  return query
  select
    u.email::text,
    p.full_name,
    o.name,
    m.role::text,
    coalesce(np.daily_digest, true),

    -- this person's open tasks due today or tomorrow
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', t.title, 'project', pr.name, 'due', t.due_date)
             order by t.due_date)
      from tasks t
      join projects pr on pr.id = t.project_id
      where t.org_id = m.org_id
        and t.assignee_id = m.user_id
        and not t.is_archived
        and t.status <> 'done'
        and t.due_date between current_date and current_date + 1
    ), '[]'::jsonb),

    -- this person's open tasks already past due
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', t.title, 'project', pr.name, 'due', t.due_date)
             order by t.due_date)
      from tasks t
      join projects pr on pr.id = t.project_id
      where t.org_id = m.org_id
        and t.assignee_id = m.user_id
        and not t.is_archived
        and t.status <> 'done'
        and t.due_date < current_date
    ), '[]'::jsonb),

    -- owners and managers: versions sent to clients and not yet decided
    case when m.role in ('owner', 'manager') then coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', d.title, 'version', v.version_no,
               'project', pr.name, 'sent', v.submitted_at::date)
             order by v.submitted_at)
      from deliverable_versions v
      join deliverables d on d.id = v.deliverable_id
      join projects pr on pr.id = d.project_id
      where v.org_id = m.org_id
        and v.approval_status = 'submitted'
        and not pr.is_archived
    ), '[]'::jsonb) else '[]'::jsonb end,

    -- clients: versions waiting for their decision on their projects
    case when m.role = 'client' then coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', d.title, 'version', v.version_no,
               'project', pr.name, 'sent', v.submitted_at::date)
             order by v.submitted_at)
      from deliverable_versions v
      join deliverables d on d.id = v.deliverable_id
      join projects pr on pr.id = d.project_id
      join project_members pm on pm.project_id = pr.id and pm.user_id = m.user_id
      where v.org_id = m.org_id
        and v.approval_status = 'submitted'
        and not pr.is_archived
    ), '[]'::jsonb) else '[]'::jsonb end

  from memberships m
  join organizations o on o.id = m.org_id and o.is_active
  join profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  left join notification_preferences np on np.user_id = m.user_id
  where m.is_active
    and u.email is not null;
end;
$$;

revoke execute on function daily_digest_data(text) from public;
grant execute on function daily_digest_data(text) to anon, authenticated;

-- Copy this value into CRON_SECRET.
select value as cron_secret from app_secrets where name = 'cron';
