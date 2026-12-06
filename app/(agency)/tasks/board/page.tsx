import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { isAdmin } from '@/lib/permissions'
import { TaskBoard, type BoardTask } from '@/components/task-board'

/**
 * Task board (US-08, FR-PRJ-08, wireframe page 16).
 *
 * Every open task in the agency, one column per status. Filter to one
 * project with ?project=<id>. Same tasks as the list view.
 * this page only moves them. The list (/tasks) has create and edit.
 */
export default async function TaskBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { user, membership } = await requireStaff()
  const { project } = await searchParams
  const supabase = await createServerSupabase()

  let query = supabase
    .from('tasks')
    .select(
      'id, title, status, priority, due_date, assignee_id, ' +
        'projects(name), assignee:profiles!tasks_assignee_id_fkey(full_name)'
    )
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('position', { ascending: true })
    .order('due_date', { ascending: true })

  if (project) query = query.eq('project_id', project)

  const [{ data: rows }, { data: projects }] = await Promise.all([
    query,
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .order('name'),
  ])

  type Row = Omit<BoardTask, 'assignee_name' | 'project_name'> & {
    projects: { name: string } | null
    assignee: { full_name: string | null } | null
  }
  const tasks: BoardTask[] = ((rows ?? []) as unknown as Row[]).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    due_date: t.due_date,
    assignee_id: t.assignee_id,
    assignee_name: t.assignee?.full_name ?? null,
    project_name: t.projects?.name ?? null,
  }))

  const manager = isAdmin(membership.role)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Task board</h1>
          <p className="text-sm text-muted-foreground">
            Drag a card to change its status.{' '}
            {manager
              ? 'You can move any task.'
              : 'You can move tasks assigned to you; a project manager signs off In Review.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/tasks${project ? `?project=${project}` : ''}`}
          className="h-9 rounded-md border border-input px-3 text-sm leading-9 hover:bg-muted"
        >
          List view
        </Link>
        <form className="flex items-center gap-2">
          <label htmlFor="project" className="text-sm text-muted-foreground">
            Project
          </label>
          <select
            id="project"
            name="project"
            defaultValue={project ?? ''}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            <option value="">All projects</option>
            {(projects ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted"
          >
            Show
          </button>
        </form>
        </div>
      </div>

      {/* key resets the board's local state when the filter changes */}
      <TaskBoard key={project ?? 'all'} initialTasks={tasks} userId={user.id} isManager={manager} />
    </div>
  )
}
