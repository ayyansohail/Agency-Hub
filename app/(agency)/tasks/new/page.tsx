import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canAssignTask } from '@/lib/permissions'
import { TaskForm } from '@/components/task-form'
import { createTask } from '../actions'
import { loadTaskFormOptions } from '../options'

/** New task (US-07). */
export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; project?: string }>
}) {
  const { membership } = await requireStaff()
  const { error, project } = await searchParams
  const supabase = await createServerSupabase()
  const { projects, staff } = await loadTaskFormOptions(supabase, membership.orgId)

  return (
    <div className="space-y-6">
      <div>
        <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
          ← Tasks
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">New task</h1>
      </div>

      {error && (
        <p className="max-w-xl rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">Create a project first.</p>
      ) : (
        <TaskForm
          action={createTask}
          projects={projects}
          staff={staff}
          canAssign={canAssignTask(membership.role)}
          submitLabel="Create task"
          defaultProjectId={project}
        />
      )}
    </div>
  )
}
