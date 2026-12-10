import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'

/**
 * Activity feed (US-19). Staff only.
 *
 * Shows the latest events from activity_log, newest first. Pick a project
 * to see only its events. Events are written by database triggers
 * (migration 013), so this page only reads.
 */

type EventRow = {
  id: string
  project_id: string | null
  actor_id: string | null
  verb: string
  meta: unknown
  created_at: string
}

const STATUS_LABELS: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  blocked: 'Blocked',
  done: 'Done',
}

function statusLabel(value: unknown) {
  const key = String(value ?? '')
  return STATUS_LABELS[key] ?? key.replaceAll('_', ' ')
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

/** Turns an event into a sentence that follows the person's name. */
function describe(event: EventRow): string {
  const meta = (event.meta ?? {}) as Record<string, unknown>
  const title = String(meta.title ?? 'an item')
  const version = meta.version_no ? `v${String(meta.version_no)}` : 'a version'

  switch (event.verb) {
    case 'task_created':
      return `created the task “${title}”`
    case 'task_status_changed':
      return `moved “${title}” from ${statusLabel(meta.from)} to ${statusLabel(meta.to)}`
    case 'task_archived':
      return `archived the task “${title}”`
    case 'version_added':
      return `added ${version} of “${title}”`
    case 'version_sent_for_review':
      return `sent ${version} of “${title}” for client review`
    case 'version_approved':
      return `approved ${version} of “${title}”`
    case 'version_changes_requested':
      return `requested changes on ${version} of “${title}”`
    default:
      return event.verb.replaceAll('_', ' ')
  }
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { membership } = await requireStaff()
  const { project: projectParam } = await searchParams
  const supabase = await createServerSupabase()

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name')
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('name', { ascending: true })

  const projectList = (projects ?? []) as { id: string; name: string }[]
  const selected =
    projectParam && projectList.some((p) => p.id === projectParam)
      ? projectParam
      : ''

  let query = supabase
    .from('activity_log')
    .select('id, project_id, actor_id, verb, meta, created_at')
    .eq('org_id', membership.orgId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (selected) query = query.eq('project_id', selected)

  const { data: rows, error } = await query
  const events = (rows ?? []) as EventRow[]

  // Look up the people's names in one go (never select('*') from profiles).
  const actorIds = Array.from(
    new Set(events.map((e) => e.actor_id).filter((id): id is string => !!id))
  )
  const names = new Map<string, string>()
  if (actorIds.length > 0) {
    const { data: people } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', actorIds)
    for (const person of (people ?? []) as { id: string; full_name: string | null }[]) {
      names.set(person.id, person.full_name || 'Unnamed user')
    }
  }
  const projectNames = new Map(projectList.map((p) => [p.id, p.name]))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
          <p className="text-sm text-muted-foreground">
            What has happened on your projects, newest first
          </p>
        </div>

        <form action="/activity" method="get" className="flex items-center gap-2">
          <select
            name="project"
            defaultValue={selected}
            aria-label="Project"
            className="h-8 rounded-md border border-border bg-background px-2 text-sm"
          >
            <option value="">All projects</option>
            {projectList.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="outline">
            Show
          </Button>
        </form>
      </div>

      {error ? (
        <p className="text-sm text-destructive">Could not load the activity.</p>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border p-10 text-center">
          <p className="text-sm font-medium">No activity yet</p>
          <p className="text-sm text-muted-foreground">
            Events appear here when tasks are created or moved and when
            deliverables are sent, approved or sent back.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border rounded-lg border border-border">
          {events.map((event) => (
            <div key={event.id} className="space-y-1 p-4">
              <p className="text-sm">
                <span className="font-medium">
                  {event.actor_id ? names.get(event.actor_id) ?? 'Someone' : 'System'}
                </span>{' '}
                {describe(event)}
              </p>
              <p className="text-xs text-muted-foreground">
                {event.project_id ? projectNames.get(event.project_id) ?? 'Project' : 'No project'}
                {' · '}
                {formatWhen(event.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
