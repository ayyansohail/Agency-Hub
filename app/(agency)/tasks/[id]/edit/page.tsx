import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { TaskForm, type TaskFormValues } from '@/components/task-form'
import { Button } from '@/components/ui/button'
import { archiveTask, updateTask } from '../../actions'
import { loadTaskFormOptions } from '../../options'

/** Edit or reassign a task — owners and managers only (US-07). */
export default async function EditTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { membership } = await requireAdmin()
  const { id } = await params
  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const [{ data: task }, { projects, staff }] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, description, project_id, assignee_id, due_date, priority, client_visible')
      .eq('id', id)
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .maybeSingle(),
    loadTaskFormOptions(supabase, membership.orgId),
  ])

  if (!task) notFound()

  return (
    <div className="space-y-6">
      <div>
        <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
          ← Tasks
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit task</h1>
      </div>

      {error && (
        <p className="max-w-xl rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <TaskForm
        action={updateTask}
        projects={projects}
        staff={staff}
        task={task as TaskFormValues}
        canAssign
        submitLabel="Save task"
      />

      <form action={archiveTask} className="max-w-xl border-t border-border pt-5">
        <input type="hidden" name="id" value={task.id} />
        <p className="mb-3 text-sm text-muted-foreground">
          Archiving hides the task from the list and board. It isn&apos;t deleted.
        </p>
        <Button type="submit" variant="outline">
          Archive task
        </Button>
      </form>
    </div>
  )
}
