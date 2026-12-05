import Link from 'next/link'
import { requireClient } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Badge } from '@/components/ui/badge'

/**
 * Client portal home (US-03 landing, US-23 client dashboard).
 *
 * RLS does the scoping: a client only ever receives their own company's
 * projects, and only versions that have been submitted (never drafts).
 * Nothing here filters by client — the database already has.
 */

const STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'On hold',
  completed: 'Completed',
  archived: 'Archived',
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export default async function PortalHomePage() {
  const { user } = await requireClient()
  const supabase = await createServerSupabase()

  const [{ data: projects }, { data: awaiting }] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name, description, status, due_date')
      .eq('is_archived', false)
      .order('due_date', { ascending: true }),
    supabase
      .from('deliverable_versions')
      .select('id, version_no, submitted_at, deliverables(id, title, projects(name))')
      .eq('approval_status', 'submitted')
      .order('submitted_at', { ascending: false }),
  ])

  const firstName = (user.fullName ?? '').split(' ')[0] || 'there'

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hello, {firstName}</h1>
        <p className="text-sm text-muted-foreground">
          Your projects and anything waiting for your review
        </p>
      </div>

      {/* Waiting for review — the one thing a client most needs to see */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Waiting for your review
        </h2>

        {!awaiting || awaiting.length === 0 ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="text-sm font-medium">You&apos;re all caught up</p>
            <p className="text-sm text-muted-foreground">
              New work sent to you for review will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {awaiting.map((version: any) => (
              <Link
                key={version.id}
                href={`/portal/deliverables/${version.deliverables?.id}`}
                className="flex items-center justify-between gap-4 p-4 hover:bg-muted/50"
              >
                <div>
                  <p className="text-sm font-medium">
                    {version.deliverables?.title} · v{version.version_no}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {version.deliverables?.projects?.name} · sent{' '}
                    {formatDate(version.submitted_at)}
                  </p>
                </div>
                <span className="text-sm font-medium">Review →</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Projects */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Your projects</h2>

        {!projects || projects.length === 0 ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="text-sm font-medium">No projects yet</p>
            <p className="text-sm text-muted-foreground">
              Projects your agency shares with you will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {projects.map((project: any) => (
              <Link
                key={project.id}
                href={`/portal/projects/${project.id}`}
                className="space-y-2 rounded-lg border border-border p-4 hover:bg-muted/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{project.name}</p>
                  <Badge variant="secondary">
                    {STATUS_LABELS[project.status] ?? project.status}
                  </Badge>
                </div>
                {project.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {project.description}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Due {formatDate(project.due_date)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
