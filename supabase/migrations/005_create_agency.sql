-- ============================================================
-- 005_create_agency.sql — agency registration (US-01, FR-AUTH-01)
--
-- Recorded after the fact: this was run directly in the Supabase SQL
-- editor on 21 November 2026 to fix registration, and is saved here so
-- the repository matches the live database. Safe to run again — every
-- statement replaces or drops only if it exists.
--
-- Why a function: registration creates an organization and then the
-- owner's membership. Done from the app, reading the new organization
-- back goes through its SELECT policy, and at that moment the user has
-- no membership yet, so the read is refused even though the insert
-- succeeded. This function does both inserts in one step, as the
-- database owner, and checks the caller is signed in.
-- ============================================================

begin;

-- Two loose policies added briefly while debugging, before this function
-- existed. They let any signed-in user make themselves owner of any
-- agency whose id they knew, so they must stay gone.
drop policy if exists "Signed-in users can create an agency" on organizations;
drop policy if exists "A user can create their own owner membership" on memberships;

create or replace function public.create_agency(agency_name text, agency_slug text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  insert into organizations (name, slug)
  values (agency_name, agency_slug)
  returning id into new_org_id;

  insert into memberships (org_id, user_id, role)
  values (new_org_id, auth.uid(), 'owner');

  return new_org_id;
end;
$$;

revoke execute on function public.create_agency(text, text) from public, anon;
grant execute on function public.create_agency(text, text) to authenticated;

commit;
