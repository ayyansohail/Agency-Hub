import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireClient } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { VersionStatus } from '@/components/version-status'
import { Badge } from '@/components/ui/badge'

/**
 * Client project page (US-23, FR-DSH-05, wireframe page 31).
 *
 * The project's status, its deliverables and the tasks the agency chose
 * to share. RLS returns only client-visible tasks and never drafts, and
 * nothing about workload, time or internal comments (BR-02).
 */

const PROJECT_STATUS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'On hold',
  completed: 'Completed',
  archived: 'Archived',
}

const TASK_STATUS: Record<string, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'On hold',
  done: 'Done',
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export default async function ClientProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireClient()
  const { id } = await params
  const supabase = await createServerSupabase()

  const { data: project } = await supabase
    .from('projects')
    .select(
      'id, name, description, status, start_date, due_date, ' +
        'deliverables(id, title, deliverable_versions(version_no, approval_status)), ' +
        'tasks(id, title, status, due_date, is_archived)'
    )
    .eq('id', id)
    .single()

  if (!project) notFound()

  const p = project as any
  const tasks = (p.tasks ?? []).filter((t: any) => !t.is_archived)
  const done = tasks.filter((t: any) => t.status === 'done').length

  return (
    <div className="space-y-8">
      <div>
        <Link href="/portal" className="text-sm text-muted-foreground hover:text-foreground">
          ← Home
        </Link>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
          <Badge variant="secondary">{PROJECT_STATUS[p.status] ?? p.status}</Badge>
        </div>
        {p.description && (
          <p className="pt-1 text-sm text-muted-foreground">{p.description}</p>
        )}
        <p className="pt-1 text-xs text-muted-foreground">
          {formatDate(p.start_date)} – {formatDate(p.due_date)}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Deliverables</h2>
        {(p.deliverables ?? []).length === 0 ? (
          <div className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground">
            Nothing has been shared with you yet.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {p.deliverables.map((d: any) => {
              const latest = [...(d.deliverable_versions ?? [])].sort(
                (a: any, b: any) => b.version_no - a.version_no
              )[0]
              return (
                <Link
                  key={d.id}
                  href={`/portal/deliverables/${d.id}`}
                  className="flex items-center justify-between gap-3 p-4 hover:bg-muted/50"
                >
                  <div>
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {latest ? `Version ${latest.version_no}` : 'No versions shared yet'}
                    </p>
                  </div>
                  {latest && <VersionStatus status={latest.approval_status} audience="client" />}
                </Link>
              )
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Progress{tasks.length > 0 ? ` · ${done} of ${tasks.length} done` : ''}
        </h2>
        {tasks.length === 0 ? (
          <div className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground">
            The team hasn&apos;t shared any tasks on this project.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {tasks.map((t: any) => (
              <div key={t.id} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-medium">{t.title}</p>
                  <p className="text-xs text-muted-foreground">Due {formatDate(t.due_date)}</p>
                </div>
                <span className="text-sm text-muted-foreground">
                  {TASK_STATUS[t.status] ?? t.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
