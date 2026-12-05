-- ============================================================
-- 006_phone.sql — contact telephone numbers (US-28)
--
-- SRS v1.1: FR-AUTH-11, FR-AUTH-12, FR-AUTH-13, FR-PRJ-16, NFR-SEC-09, D-18
--
-- What this does:
--   1. One shared validity rule for phone numbers
--   2. profiles.phone          required by the app, nullable in the database (D-18)
--   3. client_companies.contact_phone   optional
--   4. Column-level permissions on profiles, so nobody can read another
--      person's phone directly, and nobody can promote themselves to
--      platform admin
--   5. Three functions the app uses to read and write phone numbers
--   6. The signup trigger saves the phone number given at registration
--
-- Safe to run once on the live database. Adds nullable columns only, so
-- existing rows are untouched and nothing is locked for long.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Validity rule (FR-AUTH-12)
--
-- 7 to 20 characters: digits, an optional leading +, and spaces or dashes
-- between digits. lib/validation.ts must apply exactly the same rule, so
-- the user sees a friendly message before the database ever refuses it.
-- ------------------------------------------------------------
create or replace function is_valid_phone(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p is not null
     and char_length(p) between 7 and 20
     and p ~ '^\+?[0-9][0-9 -]*[0-9]$';
$$;


-- ------------------------------------------------------------
-- 2. Personal phone on every user (FR-AUTH-11)
--
-- Nullable on purpose (D-18): accounts created before this requirement
-- have no number. The app sends those users to /complete-profile and
-- blocks everything else until they save one (FR-AUTH-13).
-- ------------------------------------------------------------
alter table profiles
  add column if not exists phone text;

alter table profiles
  drop constraint if exists profiles_phone_valid;
alter table profiles
  add constraint profiles_phone_valid
  check (phone is null or is_valid_phone(phone));


-- ------------------------------------------------------------
-- 3. Optional company phone (FR-PRJ-16)
--
-- client_companies is already readable by staff only (clients_select
-- policy), so this column needs no extra protection.
-- ------------------------------------------------------------
alter table client_companies
  add column if not exists contact_phone text;

alter table client_companies
  drop constraint if exists client_companies_contact_phone_valid;
alter table client_companies
  add constraint client_companies_contact_phone_valid
  check (contact_phone is null or is_valid_phone(contact_phone));


-- ------------------------------------------------------------
-- 4. Column-level permissions on profiles (NFR-SEC-09)
--
-- Row-level security decides which ROWS a user can see. The existing
-- profiles_select policy lets anyone read the profiles of people in
-- their agency — including clients reading staff profiles. A policy
-- can't hide one column, so the column itself is withheld: nobody using
-- the app's key can select profiles.phone directly. Reads go through the
-- functions in section 5, which apply the visibility rule.
--
-- Consequence for the code: never select('*') on profiles — it now fails
-- because it includes phone. Name the columns you need.
--
-- This also closes an existing hole: profiles_update allowed a user to
-- change ANY column of their own row, including is_platform_admin. Only
-- the columns below are now writable by users.
-- ------------------------------------------------------------
revoke select, insert, update, delete on table profiles from anon, authenticated;

grant select (id, full_name, avatar_url, timezone, is_platform_admin, created_at)
  on table profiles to authenticated;

grant update (full_name, phone, avatar_url, timezone)
  on table profiles to authenticated;

-- A user still updates only their own row: profiles_update remains in
-- force (id = auth.uid()). In the app:
--   supabase.from('profiles').update({ phone }).eq('id', user.id)


-- ------------------------------------------------------------
-- 5. Functions the app calls for phone numbers
-- ------------------------------------------------------------

-- The signed-in user's own number. Null means they still need to add
-- one (FR-AUTH-13).
--   const { data: phone } = await supabase.rpc('my_phone')
create or replace function my_phone()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select phone from profiles where id = (select auth.uid());
$$;

-- Numbers of everyone in an agency, for the Team page. Returns nothing
-- unless the caller is owner, manager or employee of that agency, so a
-- client gets an empty result (NFR-SEC-09).
--   const { data } = await supabase.rpc('member_phones', { p_org: membership.orgId })
create or replace function member_phones(p_org uuid)
returns table (user_id uuid, phone text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.phone
  from memberships m
  join profiles p on p.id = m.user_id
  where m.org_id = p_org
    and m.is_active
    and is_staff(p_org);
$$;

-- An Agency Owner changes another member's number (FR-AUTH-11).
-- Refuses unless the caller owns the agency and the person is an active
-- member of it. The number can't be cleared, only replaced, because it
-- is mandatory.
--   await supabase.rpc('set_member_phone', { p_org, p_user, p_phone })
create or replace function set_member_phone(p_org uuid, p_user uuid, p_phone text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := trim(coalesce(p_phone, ''));
begin
  if my_role(p_org) is distinct from 'owner' then
    raise exception 'Only the agency owner can change another member''s phone number'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from memberships
    where org_id = p_org and user_id = p_user and is_active
  ) then
    raise exception 'That person is not a member of this agency'
      using errcode = '42501';
  end if;

  if not is_valid_phone(v_phone) then
    raise exception 'Enter a valid phone number between 7 and 20 characters'
      using errcode = '22023';
  end if;

  update profiles set phone = v_phone where id = p_user;
end;
$$;

-- Only signed-in users may call these.
revoke execute on function my_phone() from public, anon;
revoke execute on function member_phones(uuid) from public, anon;
revoke execute on function set_member_phone(uuid, uuid, text) from public, anon;

grant execute on function my_phone() to authenticated;
grant execute on function member_phones(uuid) to authenticated;
grant execute on function set_member_phone(uuid, uuid, text) to authenticated;


-- ------------------------------------------------------------
-- 6. Save the phone given at registration or invitation acceptance
--
-- The app passes it in signUp's metadata alongside full_name:
--   options: { data: { full_name, phone } }
-- An invalid number is ignored rather than failing the whole signup; the
-- user is then asked for it at sign-in. The app validates first anyway.
-- ------------------------------------------------------------
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '');
begin
  if v_phone is not null and not is_valid_phone(v_phone) then
    v_phone := null;
  end if;

  insert into profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), v_phone);

  insert into notification_preferences (user_id) values (new.id);

  return new;
end;
$$;

commit;


-- ------------------------------------------------------------
-- Checks to run after the migration (optional, read-only)
-- ------------------------------------------------------------
-- New columns exist:
--   select column_name from information_schema.columns
--   where table_name in ('profiles','client_companies')
--     and column_name in ('phone','contact_phone');
--
-- Validity rule:
--   select is_valid_phone('+92 300 1234567') as valid,     -- true
--          is_valid_phone('12345')           as too_short, -- false
--          is_valid_phone('abc-defg-hij')    as letters;   -- false
