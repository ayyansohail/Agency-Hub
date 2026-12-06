import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { ROLE_LABELS, isAdmin } from '@/lib/permissions'
import { logout } from '@/app/login/actions'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Agency dashboard (US-24, FR-DSH-01, FR-DSH-06).
 *
 * Built to answer "what needs attention?" at a glance: each project's
 * status with its overdue count, what is due in the next seven days,
 * what is sitting with clients, and the signed-in person's own work.
 *
 * requireStaff() in the (agency) layout already sent client accounts to
 * /portal, so anyone reaching this page is owner, manager or employee.
 * RLS scopes every query to this agency.
 */

const PROJECT_STATUS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'Blocked',
  completed: 'Completed',
  archived: 'Archived',
}

// Shapes of the rows the queries below return (Supabase joins come back as
// an object, or null when the related row is missing).
type Named = { name: string } | null
type ProjectRow = {
  id: string
  name: string
  status: string
  due_date: string | null
  client_companies: { company_name: string } | null
  tasks: { status: string; due_date: string | null; is_archived: boolean }[] | null
}
type DueTask = {
  id: string
  title: string
  due_date: string | null
  projects: Named
  assignee: { full_name: string | null } | null
}
type Awaiting = {
  id: string
  version_no: number
  submitted_at: string | null
  deliverables: { id: string; title: string; projects: Named } | null
}
type MyTask = { id: string; title: string; due_date: string | null; projects: Named }

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  )
}

function shortDate(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(value)
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground">
      {text}
    </div>
  )
}

export default async function DashboardPage() {
  const { user, membership } = await requireStaff()
  const supabase = await createServerSupabase()

  const iso = (d: Date) => d.toISOString().slice(0, 10)
  const today = new Date()
  const inSevenDays = new Date(today)
  inSevenDays.setDate(today.getDate() + 7)
  const todayIso = iso(today)
  const weekIso = iso(inSevenDays)

  const [
    { data: projects },
    { data: dueSoon },
    { data: awaiting },
    { data: myTasks },
  ] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name, status, due_date, client_companies(company_name), tasks(status, due_date, is_archived)')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .order('due_date', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, title, due_date, status, projects(name), assignee:profiles!tasks_assignee_id_fkey(full_name)')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .neq('status', 'done')
      .gte('due_date', todayIso)
      .lte('due_date', weekIso)
      .order('due_date', { ascending: true })
      .limit(8),
    supabase
      .from('deliverable_versions')
      .select('id, version_no, submitted_at, deliverables(id, title, projects(name))')
      .eq('org_id', membership.orgId)
      .eq('approval_status', 'submitted')
      .order('submitted_at', { ascending: true }),
    // The signed-in person's own open work (FR-DSH-06).
    supabase
      .from('tasks')
      .select('id, title, status, due_date, projects(name)')
      .eq('assignee_id', user.id)
      .eq('is_archived', false)
      .neq('status', 'done')
      .order('due_date', { ascending: true })
      .limit(8),
  ])

  // Per-project counts, worked out from each project's own tasks.
  const projectRows = ((projects ?? []) as unknown as ProjectRow[]).map((p) => {
    const open = (p.tasks ?? []).filter((t) => !t.is_archived && t.status !== 'done')
    return {
      ...p,
      openCount: open.length,
      overdueCount: open.filter((t) => t.due_date && t.due_date < todayIso).length,
    }
  })

  const overdueTotal = projectRows.reduce((sum, p) => sum + p.overdueCount, 0)
  const firstName = (user.fullName ?? '').split(' ')[0] || 'there'

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hello, {firstName}</h1>
          <p className="text-sm text-muted-foreground">
            {ROLE_LABELS[membership.role]} at {membership.orgName}
          </p>
        </div>

        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            Sign out
          </Button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active projects" value={projectRows.length} />
        <Stat label="Due in 7 days" value={dueSoon?.length ?? 0} />
        <Stat label="Overdue tasks" value={overdueTotal} />
        <Stat label="Waiting on clients" value={awaiting?.length ?? 0} />
      </div>

      {/* Projects at a glance */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Projects</h2>
        {projectRows.length === 0 ? (
          <Empty text="No active projects." />
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {projectRows.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.client_companies?.company_name ?? '—'} · due {shortDate(p.due_date)}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-muted-foreground">{p.openCount} open</span>
                  {p.overdueCount > 0 && (
                    <Badge variant="destructive">{p.overdueCount} overdue</Badge>
                  )}
                  <Badge variant="secondary">{PROJECT_STATUS[p.status] ?? p.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Next seven days */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Due in the next 7 days</h2>
          {!dueSoon || dueSoon.length === 0 ? (
            <Empty text="Nothing due this week." />
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {(dueSoon as unknown as DueTask[]).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.projects?.name ?? '—'} · {t.assignee?.full_name ?? 'Unassigned'}
                    </p>
                  </div>
                  <span className="text-sm text-muted-foreground">{shortDate(t.due_date)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Waiting on clients */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Waiting on clients</h2>
          {!awaiting || awaiting.length === 0 ? (
            <Empty text="Nothing is waiting for client review." />
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {(awaiting as unknown as Awaiting[]).map((v) => (
                <Link
                  key={v.id}
                  href={`/deliverables/${v.deliverables?.id}`}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-muted/50"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {v.deliverables?.title} · v{v.version_no}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {v.deliverables?.projects?.name ?? '—'}
                    </p>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    sent {shortDate(v.submitted_at)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Own work */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Your open tasks</h2>
        {!myTasks || myTasks.length === 0 ? (
          <Empty text="Nothing assigned to you." />
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {(myTasks as unknown as MyTask[]).map((task) => (
              <div key={task.id} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-muted-foreground">{task.projects?.name ?? 'No project'}</p>
                </div>
                <span className="text-sm text-muted-foreground">{shortDate(task.due_date)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {isAdmin(membership.role) && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Quick links</h2>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/team">Team</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/deliverables">Deliverables</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/tasks/board">Task board</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
