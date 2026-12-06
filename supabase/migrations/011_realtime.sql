-- 011_realtime.sql — live project messages (US-18)
--
-- Adds the messages table to Supabase Realtime, so an open Messages page
-- updates by itself when someone posts. Realtime still applies the
-- messages_select policy: clients are never sent internal notes.
--
-- Safe to run more than once.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
