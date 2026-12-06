import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canAssignTask, canCreateTask } from '@/lib/permissions'
import { TASK_STATUSES, TASK_STATUS_LABELS, type TaskStatus } from '@/lib/task-status'
import { PRIORITIES } from '@/components/task-form'
import { cn } from '@/lib/utils'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/**
 * Task list (US-07 task list, FR-PRJ-09).
 *
 * Every open task in the agency, filtered by project, assignee, status and
 * priority, and sorted by due date, priority, status or title. Filters are
 * plain links/GET parameters, so a filtered view can be bookmarked.
 * Same data as the board (/tasks/board).
 */

type Row = {
  id: string
  title: string
  status: TaskStatus
  priority: string
  due_date: string | null
  client_visible: boolean
  assignee_id: string | null
  projects: { name: string } | null
  assignee: { full_name: string | null } | null
}

const SORTS: Record<string, { label: string; column: string; ascending: boolean }> = {
  due: { label: 'Due date', column: 'due_date', ascending: true },
  priority: { label: 'Priority', column: 'priority', ascending: false },
  status: { label: 'Status', column: 'status', ascending: true },
  title: { label: 'Title', column: 'title', ascending: true },
}

const PRIORITY_LABEL = Object.fromEntries(PRIORITIES.map((p) => [p.value, p.label]))

const selectClass =
  'h-9 rounded-md border border-input bg-transparent px-2 text-sm'

function shortDate(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(value)
  )
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    project?: string
    assignee?: string
    status?: string
    priority?: string
    sort?: string
    saved?: string
    error?: string
    task?: string
  }>
}) {
  const { user, membership } = await requireStaff()
  const filters = await searchParams
  const supabase = await createServerSupabase()
  const sort = SORTS[filters.sort ?? ''] ? (filters.sort as string) : 'due'

  let query = supabase
    .from('tasks')
    .select(
      'id, title, status, priority, due_date, client_visible, assignee_id, ' +
        'projects(name), assignee:profiles!tasks_assignee_id_fkey(full_name)'
    )
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order(SORTS[sort].column, { ascending: SORTS[sort].ascending, nullsFirst: false })
    .order('due_date', { ascending: true, nullsFirst: false })
    .limit(500)

  if (filters.project) query = query.eq('project_id', filters.project)
  if (filters.assignee === 'me') query = query.eq('assignee_id', user.id)
  else if (filters.assignee === 'none') query = query.is('assignee_id', null)
  else if (filters.assignee) query = query.eq('assignee_id', filters.assignee)
  if (filters.status && TASK_STATUSES.includes(filters.status as TaskStatus)) {
    query = query.eq('status', filters.status)
  } else if (filters.status !== 'all') {
    // Finished work is hidden unless asked for.
    query = query.neq('status', 'done')
  }
  if (filters.priority && PRIORITY_LABEL[filters.priority]) {
    query = query.eq('priority', filters.priority)
  }

  const [{ data: rows }, { data: projects }, { data: members }] = await Promise.all([
    query,
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .order('name'),
    supabase
      .from('memberships')
      .select('user_id, profiles(full_name)')
      .eq('org_id', membership.orgId)
      .eq('is_active', true)
      .in('role', ['owner', 'manager', 'employee']),
  ])

  const tasks = (rows ?? []) as unknown as Row[]
  const staff = ((members ?? []) as unknown as {
    user_id: string
    profiles: { full_name: string | null } | null
  }[]).map((m) => ({ id: m.user_id, name: m.profiles?.full_name ?? 'Unnamed member' }))

  const today = new Date().toISOString().slice(0, 10)
  const mayEdit = canAssignTask(membership.role)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            {mayEdit
              ? 'Click a task to edit or reassign it.'
              : 'Your team’s tasks. Change status on the board.'}
          </p>
        </div>
        <div className="flex gap-2">
        <Button asChild variant="outline">
  <Link href="/tasks/mine">My Tasks</Link>
</Button>

<Button asChild variant="outline">
  <Link href="/tasks/board">Board view</Link>
</Button>
          {canCreateTask(membership.role) && (
            <Button asChild>
              <Link href={`/tasks/new${filters.project ? `?project=${filters.project}` : ''}`}>
                New task
              </Link>
            </Button>
          )}
        </div>
      </div>

      {filters.saved && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">{filters.saved}</p>
      )}
      {filters.error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {filters.error}
        </p>
      )}

      <form className="flex flex-wrap items-center gap-2">
        <select name="project" defaultValue={filters.project ?? ''} className={selectClass} aria-label="Project">
          <option value="">All projects</option>
          {(projects ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select name="assignee" defaultValue={filters.assignee ?? ''} className={selectClass} aria-label="Assignee">
          <option value="">Anyone</option>
          <option value="me">Me</option>
          <option value="none">Unassigned</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={filters.status ?? ''} className={selectClass} aria-label="Status">
          <option value="">Not done</option>
          <option value="all">Any status</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select name="priority" defaultValue={filters.priority ?? ''} className={selectClass} aria-label="Priority">
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={sort} className={selectClass} aria-label="Sort by">
          {Object.entries(SORTS).map(([key, s]) => (
            <option key={key} value={key}>
              Sort: {s.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline" size="sm" className="h-9">
          Apply
        </Button>
        <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
          Clear
        </Link>
      </form>

      {tasks.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
          No tasks match.
        </div>
      ) : (
        <div className="rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Client</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((t) => {
                const overdue = t.due_date && t.due_date < today && t.status !== 'done'
                return (
                  <TableRow key={t.id} className={cn(filters.task === t.id && 'bg-muted')}>
                    <TableCell>
                      {mayEdit ? (
                        <Link href={`/tasks/${t.id}/edit`} className="font-medium hover:underline">
                          {t.title}
                        </Link>
                      ) : (
                        <span className="font-medium">{t.title}</span>
                      )}
                      <span className="block text-xs text-muted-foreground">
                        {t.projects?.name ?? '—'}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {t.assignee_id === user.id ? 'You' : (t.assignee?.full_name ?? 'Unassigned')}
                    </TableCell>
                    <TableCell className="text-sm">{PRIORITY_LABEL[t.priority] ?? t.priority}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{TASK_STATUS_LABELS[t.status]}</Badge>
                    </TableCell>
                    <TableCell className={cn('text-sm', overdue && 'font-medium text-destructive')}>
                      {overdue ? `Overdue · ${shortDate(t.due_date)}` : shortDate(t.due_date)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {t.client_visible ? 'Visible' : 'Internal'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
