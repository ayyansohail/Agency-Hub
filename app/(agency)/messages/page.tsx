import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { MessageThread, type ThreadMessage } from '@/components/message-thread'
import { cn } from '@/lib/utils'

/** Project messages — agency side (US-18, wireframe page 27). */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; error?: string }>
}) {
  const { user, membership } = await requireStaff()
  const { project, error } = await searchParams
  const supabase = await createServerSupabase()

  const [{ data: projects }, { data: clientMembers }] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .order('name'),
    supabase
      .from('memberships')
      .select('user_id')
      .eq('org_id', membership.orgId)
      .eq('role', 'client'),
  ])

  const selected = (projects ?? []).find((p) => p.id === project) ?? projects?.[0] ?? null

  const { data: rows } = selected
    ? await supabase
        .from('messages')
        .select('id, body, internal_only, created_at, author_id, author:profiles(full_name)')
        .eq('project_id', selected.id)
        .order('created_at', { ascending: false })
        .limit(100)
    : { data: [] }

  const messages = ((rows ?? []) as unknown as ThreadMessage[]).reverse()
  const clientIds = new Set((clientMembers ?? []).map((m) => m.user_id as string))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
        <p className="text-sm text-muted-foreground">
          One conversation per project. Messages are internal unless you untick Internal.
        </p>
      </div>

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {!selected ? (
        <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
          No projects yet.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {(projects ?? []).map((p) => (
              <Link
                key={p.id}
                href={`/messages?project=${p.id}`}
                className={cn(
                  'whitespace-nowrap rounded-md px-3 py-2 text-sm',
                  p.id === selected.id
                    ? 'bg-muted font-medium'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
              >
                {p.name}
              </Link>
            ))}
          </nav>

          <MessageThread
            projectId={selected.id}
            messages={messages}
            currentUserId={user.id}
            clientIds={clientIds}
            audience="agency"
          />
        </div>
      )}
    </div>
  )
}
