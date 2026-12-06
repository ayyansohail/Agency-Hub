import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import WorkloadView from './workload-view'

type MemberRow = {
  user_id: string
  profiles: {
    full_name: string | null
  } | null
}

type ProjectRow = {
  id: string
  name: string
}

type TaskRow = {
  id: string
  title: string
  project_id: string
  assignee_id: string | null
  status: string
  priority: string
  due_date: string | null
  is_archived: boolean
}

type EntryRow = {
  id: string
  user_id: string
  task_id: string
  entry_date: string
  minutes: number
}

export default async function WorkloadPage() {
  const { user, membership } = await requireAdmin()
  const supabase = await createServerSupabase()

  const orgId = membership.orgId

  const [
    projectsResult,
    membersResult,
  ] = await Promise.all([

    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', orgId)
      .eq('is_archived', false)
      .order('name'),

    supabase
      .from('memberships')
      .select('user_id, profiles(full_name)')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .eq('role', 'employee'),

  ])

  let loadError = Boolean(
    projectsResult.error ||
    membersResult.error
  )

  let projects = (
    projectsResult.data ?? []
  ) as ProjectRow[]

  const members = (
    membersResult.data ?? []
  ) as unknown as MemberRow[]

  if (membership.role === 'manager') {
    const { data, error } = await supabase
      .from('project_members')
      .select('project_id')
      .eq('user_id', user.id)

    if (error) loadError = true

    const allowedProjects = new Set(
      (data ?? []).map(
        (row: { project_id: string }) =>
          row.project_id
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

  const projectIds = projects.map(
    project => project.id
  )

  const tasks: TaskRow[] = []

  const projectMemberships: {
    project_id: string
    user_id: string
  }[] = []

  if (!loadError) {
    for (
      let i = 0;
      i < projectIds.length;
      i += 100
    ) {
      const batch = projectIds.slice(i, i + 100)

      let offset = 0

      while (true) {
        const { data, error } = await supabase
          .from('tasks')
          .select(
            'id, title, project_id, assignee_id, status, priority, due_date, is_archived'
          )
          .eq('org_id', orgId)
          .in('project_id', batch)
          .order('id')
          .range(offset, offset + 499)

        if (error) {
          loadError = true
          break
        }

        const rows = (data ?? []) as TaskRow[]

        tasks.push(...rows)

        if (rows.length < 500) break

        offset += 500
      }

      offset = 0

      while (true) {
        const { data, error } = await supabase
          .from('project_members')
          .select('project_id, user_id')
          .in('project_id', batch)
          .order('id')
          .range(offset, offset + 499)

        if (error) {
          loadError = true
          break
        }

        const rows = data ?? []

        projectMemberships.push(...rows)

        if (rows.length < 500) break

        offset += 500
      }

      if (loadError) break
    }
  }

  const entries: EntryRow[] = []

  const taskIds = tasks.map(task => task.id)

  if (!loadError) {
    for (
      let i = 0;
      i < taskIds.length;
      i += 100
    ) {
      const batch = taskIds.slice(i, i + 100)

      let offset = 0

      while (true) {
        const { data, error } = await supabase
          .from('time_entries')
          .select(
            'id, user_id, task_id, entry_date, minutes'
          )
          .eq('org_id', orgId)
          .in('task_id', batch)
          .order('id')
          .range(offset, offset + 499)

        if (error) {
          loadError = true
          break
        }

        const rows = (data ?? []) as EntryRow[]

        entries.push(...rows)

        if (rows.length < 500) break

        offset += 500
      }

      if (loadError) break
    }
  }

  const relevantUsers = new Set<string>()

  projectMemberships.forEach(member => {
    relevantUsers.add(member.user_id)
  })

  tasks.forEach(task => {
    if (task.assignee_id) {
      relevantUsers.add(task.assignee_id)
    }
  })

  entries.forEach(entry => {
    relevantUsers.add(entry.user_id)
  })

  const employees = members
    .filter(member =>
      membership.role === 'owner' ||
      relevantUsers.has(member.user_id)
    )
    .map(member => ({
      id: member.user_id,
      name:
        member.profiles?.full_name ??
        'Unnamed employee',
    }))
    .sort((a, b) =>
      a.name.localeCompare(b.name)
    )

  const employeeIds = new Set(
    employees.map(employee => employee.id)
  )

  const visibleTasks = tasks
    .filter(task =>
      task.assignee_id &&
      employeeIds.has(task.assignee_id)
    )
    .map(task => ({
      id: task.id,
      title: task.title,
      projectId: task.project_id,
      projectName:
        projectMap.get(task.project_id) ??
        'Unknown project',
      assigneeId: task.assignee_id!,
      status: task.status,
      priority: task.priority,
      dueDate: task.due_date,
      archived: task.is_archived,
    }))

  const taskProjectMap = new Map(
    tasks.map(task => [
      task.id,
      task.project_id,
    ])
  )

  const visibleEntries = entries
    .filter(entry =>
      employeeIds.has(entry.user_id) &&
      taskProjectMap.has(entry.task_id)
    )
    .map(entry => ({
      id: entry.id,
      userId: entry.user_id,
      projectId:
        taskProjectMap.get(entry.task_id)!,
      date: entry.entry_date,
      minutes: entry.minutes,
    }))

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Employee Workload
          </h1>

          <p className="text-sm text-muted-foreground">
            Review assigned tasks, deadlines and weekly capacity.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link href="/reports">
            Time Report
          </Link>
        </Button>

      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-lg border p-5 text-sm text-destructive"
        >
          Could not load employee workload data.
          Please refresh the page.
        </p>
      ) : (
        <WorkloadView
          orgId={orgId}
          userId={user.id}
          employees={employees}
          projects={projects}
          tasks={visibleTasks}
          entries={visibleEntries}
          projectMemberships={
            projectMemberships
              .filter(member =>
                employeeIds.has(member.user_id)
              )
              .map(member => ({
                projectId: member.project_id,
                userId: member.user_id,
              }))
          }
        />
      )}

    </div>
  )
}