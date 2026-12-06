import Link from 'next/link'
import { requireClient } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { MessageThread, type ThreadMessage } from '@/components/message-thread'
import { cn } from '@/lib/utils'

/**
 * Project messages — client portal (US-18).
 * RLS returns only this client's projects and never internal messages.
 */
export default async function PortalMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; error?: string }>
}) {
  const { user, membership } = await requireClient()
  const { project, error } = await searchParams
  const supabase = await createServerSupabase()

  const [{ data: projects }, { data: clientMembers }] = await Promise.all([
    supabase.from('projects').select('id, name').eq('is_archived', false).order('name'),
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
        <p className="text-sm text-muted-foreground">Talk to the team about your project.</p>
      </div>

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {!selected ? (
        <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
          You don&apos;t have any projects yet.
        </div>
      ) : (
        <div className="space-y-4">
          {(projects ?? []).length > 1 && (
            <nav className="flex gap-1 overflow-x-auto">
              {(projects ?? []).map((p) => (
                <Link
                  key={p.id}
                  href={`/portal/messages?project=${p.id}`}
                  className={cn(
                    'whitespace-nowrap rounded-md px-3 py-2 text-sm',
                    p.id === selected.id
                      ? 'bg-muted font-medium'
                      : 'text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  {p.name}
                </Link>
              ))}
            </nav>
          )}

          <MessageThread
            projectId={selected.id}
            messages={messages}
            currentUserId={user.id}
            clientIds={clientIds}
            audience="client"
          />
        </div>
      )}
    </div>
  )
}
