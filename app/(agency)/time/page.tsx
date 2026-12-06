import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import TimeTracker from './timer'

type TaskRow = {
  id: string
  title: string
  projects: { name: string } | null
}

type EntryRow = {
  id: string
  task_id: string
  entry_date: string
  minutes: number
  note: string | null
  tasks: { title: string } | null
}

export default async function TimePage() {
  const { user, membership } = await requireStaff()
  const supabase = await createServerSupabase()

  const [
    { data: taskRows, error: taskError },
    { data: entryRows, error: entryError },
  ] = await Promise.all([

    supabase
      .from('tasks')
      .select('id, title, projects(name)')
      .eq('org_id', membership.orgId)
      .eq('assignee_id', user.id)
      .eq('is_archived', false)
      .order('title'),

    supabase
      .from('time_entries')
      .select(
        'id, task_id, entry_date, minutes, note, tasks(title)'
      )
      .eq('org_id', membership.orgId)
      .eq('user_id', user.id)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false }),

  ])

  const tasks = (
    (taskRows ?? []) as unknown as TaskRow[]
  ).map(task => ({
    id: task.id,
    title: task.title,
    project: task.projects?.name ?? 'Project',
  }))

  const entries = (
    (entryRows ?? []) as unknown as EntryRow[]
  ).map(entry => ({
    id: entry.id,
    task_id: entry.task_id,
    task: entry.tasks?.title ?? 'Unavailable task',
    entry_date: entry.entry_date,
    minutes: entry.minutes,
    note: entry.note,
  }))

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Time Tracking
          </h1>

          <p className="text-sm text-muted-foreground">
            Track and manage time spent on your assigned tasks.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link href="/tasks/mine">
            My Tasks
          </Link>
        </Button>

      </div>

      {taskError || entryError ? (
        <p role="alert" className="rounded-lg border p-5 text-sm text-destructive">
          Could not load time tracking data.
          Please refresh the page.
        </p>
      ) : (
        <TimeTracker
          userId={user.id}
          orgId={membership.orgId}
          tasks={tasks}
          entries={entries}
        />
      )}

    </div>
  )
}