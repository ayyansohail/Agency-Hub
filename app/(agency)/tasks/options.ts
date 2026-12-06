import type { createServerSupabase } from '@/lib/supabase'

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>

/**
 * The choices the task form needs: the agency's open projects and its
 * active team members (US-07). Shared by /tasks/new and /tasks/[id]/edit.
 */
export async function loadTaskFormOptions(supabase: Supabase, orgId: string) {
  const [{ data: projects }, { data: members }] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', orgId)
      .eq('is_archived', false)
      .order('name'),
    supabase
      .from('memberships')
      .select('user_id, profiles(full_name)')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .in('role', ['owner', 'manager', 'employee']),
  ])

  const staff = ((members ?? []) as unknown as {
    user_id: string
    profiles: { full_name: string | null } | null
  }[])
    .map((m) => ({ user_id: m.user_id, name: m.profiles?.full_name ?? 'Unnamed member' }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return { projects: projects ?? [], staff }
}
