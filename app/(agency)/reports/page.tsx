import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import TimeReport from './time-report'

type ProjectRow = {
  id: string
  name: string
}

type TaskRow = {
  id: string
  title: string
  project_id: string
}

type MemberRow = {
  user_id: string
  profiles: {
    full_name: string | null
  } | null
}

type TimeEntryRow = {
  id: string
  task_id: string
  user_id: string
  entry_date: string
  minutes: number
  note: string | null
}

export default async function ReportsPage() {
  const { user, membership } = await requireAdmin()
  const supabase = await createServerSupabase()

  const orgId = membership.orgId

  const [
    projectsResult,
    tasksResult,
    membersResult,
  ] = await Promise.all([
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', orgId)
      .order('name'),

    supabase
      .from('tasks')
      .select('id, title, project_id')
      .eq('org_id', orgId)
      .order('title'),

    supabase
      .from('memberships')
      .select('user_id, profiles(full_name)')
      .eq('org_id', orgId)
      .in('role', ['owner', 'manager', 'employee']),
  ])

  let loadError = Boolean(
    projectsResult.error ||
    tasksResult.error ||
    membersResult.error
  )

  let projects = (
    projectsResult.data ?? []
  ) as ProjectRow[]

  const allTasks = (
    tasksResult.data ?? []
  ) as TaskRow[]

  const members = (
    membersResult.data ?? []
  ) as unknown as MemberRow[]

  // Managers only see projects assigned to them.
  if (membership.role === 'manager') {
    const { data, error } = await supabase
      .from('project_members')
      .select('project_id')
      .eq('user_id', user.id)

    if (error) {
      loadError = true
    }

    const allowedProjects = new Set(
      (data ?? []).map(
        (row: { project_id: string }) => row.project_id
      )
    )

    projects = projects.filter(project =>
      allowedProjects.has(project.id)
    )
  }

  const projectMap = new Map(
    projects.map(project => [
      project.id,
      project.name,
    ])
  )

  const tasks = allTasks.filter(task =>
    projectMap.has(task.project_id)
  )

  const taskMap = new Map(
    tasks.map(task => [task.id, task])
  )

  const memberMap = new Map(
    members.map(member => [
      member.user_id,
      member.profiles?.full_name ?? 'Unnamed member',
    ])
  )

  const rawEntries: TimeEntryRow[] = []

  // Fetch time entries only for permitted tasks.
  // Pagination prevents the default Supabase row
  // limit from silently truncating the report.
  const taskIds = tasks.map(task => task.id)

  if (!loadError) {
    for (let i = 0; i < taskIds.length; i += 100) {
      const batch = taskIds.slice(i, i + 100)

      let offset = 0

      while (true) {
        const { data, error } = await supabase
          .from('time_entries')
          .select(
            'id, task_id, user_id, entry_date, minutes, note'
          )
          .eq('org_id', orgId)
          .in('task_id', batch)
          .order('entry_date', { ascending: false })
          .order('id')
          .range(offset, offset + 499)

        if (error) {
          loadError = true
          break
        }

        const rows = (data ?? []) as TimeEntryRow[]

        rawEntries.push(...rows)

        if (rows.length < 500) {
          break
        }

        offset += 500
      }

      if (loadError) break
    }
  }

  const entries = rawEntries.flatMap(entry => {
    const task = taskMap.get(entry.task_id)

    if (!task) return []

    return [{
      id: entry.id,
      taskId: entry.task_id,
      taskName: task.title,
      projectId: task.project_id,
      projectName:
        projectMap.get(task.project_id) ??
        'Unavailable project',
      userId: entry.user_id,
      employeeName:
        memberMap.get(entry.user_id) ??
        'Former or unavailable member',
      date: entry.entry_date,
      minutes: entry.minutes,
      note: entry.note,
    }]
  })

  const employeeOptions = new Map<
    string,
    { id: string; name: string }
  >()

  // Owners can filter by all agency staff.
  if (membership.role === 'owner') {
    members.forEach(member => {
      employeeOptions.set(member.user_id, {
        id: member.user_id,
        name:
          member.profiles?.full_name ??
          'Unnamed member',
      })
    })
  }

  // Managers only receive employee names associated
  // with entries in their permitted projects.
  entries.forEach(entry => {
    employeeOptions.set(entry.userId, {
      id: entry.userId,
      name: entry.employeeName,
    })
  })

  const employees = Array.from(
    employeeOptions.values()
  ).sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Time Report
          </h1>

          <p className="text-sm text-muted-foreground">
            Review time logged across your accessible projects.
          </p>
        </div>

       <div className="flex flex-wrap gap-2">

  <Button asChild>
    <Link href="/reports/workload">
      Employee Workload
    </Link>
  </Button>

  <Button asChild variant="outline">
    <Link href="/time">
      Time Tracking
    </Link>
  </Button>

</div>

      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-lg border p-5 text-sm text-destructive"
        >
          Could not load report data.
          Please refresh the page.
        </p>
      ) : (
        <TimeReport
          entries={entries}
          projects={projects}
          tasks={tasks.map(task => ({
            id: task.id,
            name: task.title,
            projectId: task.project_id,
          }))}
          employees={employees}
        />
      )}

    </div>
  )
}