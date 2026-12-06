import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { isAdmin } from '@/lib/permissions'
import { cn } from '@/lib/utils'

import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from '@/lib/task-status'

import { PRIORITIES } from '@/components/task-form'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import StatusControl from './status-control'

type TaskRow = {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: string
  due_date: string | null
  project_id: string
  projects: { name: string } | null
}

const PRIORITY_LABEL = Object.fromEntries(
  PRIORITIES.map(p => [p.value, p.label])
)

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm'

function formatDate(value: string | null) {
  if (!value) return 'No deadline'

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value))
}

function localToday(timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())

    const year = parts.find(p => p.type === 'year')?.value
    const month = parts.find(p => p.type === 'month')?.value
    const day = parts.find(p => p.type === 'day')?.value

    return `${year}-${month}-${day}`
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string
    priority?: string
  }>
}) {
  const { user, membership } = await requireStaff()
  const filters = await searchParams
  const supabase = await createServerSupabase()

  const isManager = isAdmin(membership.role)

  const today = localToday(
    user.timezone || 'Asia/Karachi'
  )

  const statusFilter =
    filters.status === 'all' ||
    filters.status === 'open' ||
    TASK_STATUSES.includes(filters.status as TaskStatus)
      ? filters.status
      : 'open'

  const priorityFilter = filters.priority ?? ''

  const { data: rows, error } = await supabase
    .from('tasks')
    .select(
      'id, title, description, status, priority, due_date, project_id, projects(name)'
    )
    .eq('org_id', membership.orgId)
    .eq('assignee_id', user.id)
    .eq('is_archived', false)
    .order('due_date', {
      ascending: true,
      nullsFirst: false,
    })
    .order('title', { ascending: true })

  const tasks = (rows ?? []) as unknown as TaskRow[]

  const openTasks = tasks.filter(
    task => task.status !== 'done'
  )

  const overdueTasks = openTasks.filter(
    task => task.due_date && task.due_date < today
  )

  const completedTasks = tasks.filter(
    task => task.status === 'done'
  )

  const visibleTasks = tasks.filter(task => {
    if (
      statusFilter === 'open' &&
      task.status === 'done'
    ) {
      return false
    }

    if (
      statusFilter !== 'open' &&
      statusFilter !== 'all' &&
      task.status !== statusFilter
    ) {
      return false
    }

    if (
      priorityFilter &&
      task.priority !== priorityFilter
    ) {
      return false
    }

    return true
  })

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            My Tasks
          </h1>

          <p className="text-sm text-muted-foreground">
            View and manage the tasks assigned to you.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
            <Button asChild>
  <Link href="/time">Track time</Link>
</Button>
          <Button asChild variant="outline">
            <Link href="/tasks">
              All tasks
            </Link>
          </Button>

          <Button asChild variant="outline">
            <Link href="/tasks/board">
              Board view
            </Link>
          </Button>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border p-6 text-sm text-destructive"
        >
          Could not load your tasks. Please refresh the page.
        </p>
      ) : (
        <>

          <div className="grid gap-4 sm:grid-cols-3">

            <div className="space-y-3 rounded-xl border p-5">
              <p className="text-sm font-medium text-muted-foreground">
                Open tasks
              </p>

              <p className="text-3xl font-semibold">
                {openTasks.length}
              </p>
            </div>

            <div className="space-y-3 rounded-xl border p-5">
              <p className="text-sm font-medium text-muted-foreground">
                Overdue
              </p>

              <p
                className={cn(
                  'text-3xl font-semibold',
                  overdueTasks.length > 0 && 'text-destructive'
                )}
              >
                {overdueTasks.length}
              </p>
            </div>

            <div className="space-y-3 rounded-xl border p-5">
              <p className="text-sm font-medium text-muted-foreground">
                Completed
              </p>

              <p className="text-3xl font-semibold">
                {completedTasks.length}
              </p>
            </div>

          </div>

          <form className="flex flex-wrap items-center gap-2">

            <select
              name="status"
              defaultValue={statusFilter}
              className={selectClass}
              aria-label="Filter by status"
            >
              <option value="open">Open tasks</option>
              <option value="all">All statuses</option>

              {TASK_STATUSES.map(status => (
                <option key={status} value={status}>
                  {TASK_STATUS_LABELS[status]}
                </option>
              ))}
            </select>

            <select
              name="priority"
              defaultValue={priorityFilter}
              className={selectClass}
              aria-label="Filter by priority"
            >
              <option value="">All priorities</option>

              {PRIORITIES.map(priority => (
                <option
                  key={priority.value}
                  value={priority.value}
                >
                  {priority.label}
                </option>
              ))}
            </select>

            <Button type="submit" variant="outline">
              Apply
            </Button>

            <Link
              href="/tasks/mine"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Clear
            </Link>

          </form>

          {visibleTasks.length === 0 ? (
            <div className="rounded-lg border p-10 text-center">
              <p className="font-medium">
                No tasks found
              </p>

              <p className="mt-2 text-sm text-muted-foreground">
                {tasks.length === 0
                  ? 'You do not have any assigned tasks yet.'
                  : 'No assigned tasks match your selected filters.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">

              <Table>

                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>

                  {visibleTasks.map(task => {
                    const overdue =
                      task.due_date &&
                      task.due_date < today &&
                      task.status !== 'done'

                    return (
                      <TableRow key={task.id}>

                        <TableCell>
                          <p className="font-medium">
                            {task.title}
                          </p>

                          <Link
                            href={`/projects/${task.project_id}`}
                            className="block text-xs text-muted-foreground hover:underline"
                          >
                            {task.projects?.name ?? 'Project'}
                          </Link>

                          {task.description && (
                            <p className="mt-1 max-w-sm whitespace-normal text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          )}
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={
                              task.priority === 'urgent'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {PRIORITY_LABEL[task.priority] ??
                              task.priority}
                          </Badge>
                        </TableCell>

                        <TableCell
                          className={cn(
                            'text-sm',
                            overdue &&
                              'font-medium text-destructive'
                          )}
                        >
                          {formatDate(task.due_date)}

                          {overdue && (
                            <span className="block text-xs">
                              Overdue
                            </span>
                          )}
                        </TableCell>

                        <TableCell>
                          <StatusControl
                            key={`${task.id}:${task.status}`}
                            taskId={task.id}
                            status={task.status}
                            isManager={isManager}
                          />
                        </TableCell>

                      </TableRow>
                    )
                  })}

                </TableBody>

              </Table>

            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Showing {visibleTasks.length} of {tasks.length} assigned tasks.
            Sorted by earliest deadline.
          </p>

        </>
      )}

    </div>
  )
}