-- ============================================================
-- 007_invitations.sql — accepting an invitation (US-03)
--
-- SRS: FR-AUTH-03, FR-AUTH-04, FR-AUTH-05, BR-03
--
-- The person opening an invitation link is not a member of the agency
-- yet, so RLS (correctly) won't let them read the invitations table.
-- These two functions open exactly one invitation, found by its secret
-- token, and nothing else.
--
-- Safe to run more than once.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Look up an invitation by its token, for the acceptance page.
--
-- Callable without signing in: the token itself is the secret, and only
-- the agency name, role, invited email and state are returned. An
-- invitation still marked pending but past its expiry date is reported
-- as expired (FR-AUTH-04: links last 7 days).
--   const { data } = await supabase.rpc('get_invitation', { p_token: token })
-- ------------------------------------------------------------
create or replace function get_invitation(p_token text)
returns table (
  org_name       text,
  role           member_role,
  email          text,
  status         text,
  client_company text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.name,
    i.role,
    i.email,
    case
      when i.status = 'pending' and i.expires_at < now() then 'expired'
      else i.status::text
    end,
    c.company_name
  from invitations i
  join organizations o on o.id = i.org_id
  left join client_companies c on c.id = i.client_id
  where i.token = p_token;
$$;


-- ------------------------------------------------------------
-- 2. Accept an invitation as the signed-in user.
--
-- Checks, in order: signed in; the invitation exists and is still
-- pending and unexpired; and the signed-in account's email matches the
-- invited email, so a forwarded link can't be used by someone else.
--
-- Then it adds the membership (or reactivates an old one, FR-AUTH-05),
-- marks the invitation accepted so the link works only once, and returns
-- the role so the app knows where to send the user.
--
-- A client is also added to every open project of their company, so
-- their portal isn't empty on first sign-in.
--   const { data: role } = await supabase.rpc('accept_invitation', { p_token: token })
-- ------------------------------------------------------------
create or replace function accept_invitation(p_token text)
returns member_role
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv   invitations%rowtype;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to accept this invitation' using errcode = '42501';
  end if;

  select * into v_inv from invitations where token = p_token for update;

  if not found then
    raise exception 'This invitation link is not valid' using errcode = '22023';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation has already been used or cancelled' using errcode = '22023';
  end if;
  if v_inv.expires_at < now() then
    update invitations set status = 'expired' where id = v_inv.id;
    raise exception 'This invitation has expired' using errcode = '22023';
  end if;

  select email into v_email from auth.users where id = auth.uid();
  if lower(v_email) <> lower(v_inv.email) then
    raise exception 'This invitation was sent to a different email address' using errcode = '42501';
  end if;

  insert into memberships (org_id, user_id, role, client_id, is_active)
  values (v_inv.org_id, auth.uid(), v_inv.role, v_inv.client_id, true)
  on conflict (org_id, user_id) do update
    set role = excluded.role,
        client_id = excluded.client_id,
        is_active = true;

  if v_inv.role = 'client' and v_inv.client_id is not null then
    insert into project_members (project_id, user_id)
    select p.id, auth.uid()
    from projects p
    where p.client_id = v_inv.client_id and not p.is_archived
    on conflict (project_id, user_id) do nothing;
  end if;

  update invitations
     set status = 'accepted', accepted_at = now()
   where id = v_inv.id;

  return v_inv.role;
end;
$$;

revoke execute on function get_invitation(text) from public;
grant execute on function get_invitation(text) to anon, authenticated;

revoke execute on function accept_invitation(text) from public, anon;
grant execute on function accept_invitation(text) to authenticated;

commit;
