import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/**
 * Create / edit task form (US-07, FR-PRJ-04, FR-PRJ-06).
 *
 * Plain server-rendered form, used by /tasks/new and /tasks/[id]/edit.
 * Owners and managers can pick any team member and choose whether the
 * client sees the task. Employees create tasks for themselves only
 * (canAssignTask in lib/permissions.ts); the server enforces the same.
 */

export type TaskFormValues = {
  id?: string
  title: string
  description: string | null
  project_id: string
  assignee_id: string | null
  due_date: string | null
  priority: string
  client_visible: boolean
}

export const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
]

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function TaskForm({
  action,
  projects,
  staff,
  task,
  canAssign,
  submitLabel,
  defaultProjectId,
}: {
  action: (formData: FormData) => Promise<void>
  projects: { id: string; name: string }[]
  staff: { user_id: string; name: string }[]
  task?: TaskFormValues
  canAssign: boolean
  submitLabel: string
  defaultProjectId?: string
}) {
  return (
    <form action={action} className="max-w-xl space-y-5">
      {task?.id && <input type="hidden" name="id" value={task.id} />}

      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required maxLength={200} defaultValue={task?.title} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          rows={4}
          maxLength={5000}
          defaultValue={task?.description ?? ''}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="project_id">Project</Label>
          <select
            id="project_id"
            name="project_id"
            required
            defaultValue={task?.project_id ?? defaultProjectId ?? ''}
            className={selectClass}
          >
            <option value="" disabled>
              Choose a project
            </option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="assignee_id">Assignee</Label>
          {canAssign ? (
            <select
              id="assignee_id"
              name="assignee_id"
              defaultValue={task?.assignee_id ?? ''}
              className={selectClass}
            >
              <option value="">Unassigned</option>
              {staff.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="flex h-9 items-center text-sm text-muted-foreground">You</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date">Due date</Label>
          <Input id="due_date" name="due_date" type="date" defaultValue={task?.due_date ?? ''} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="priority">Priority</Label>
          <select
            id="priority"
            name="priority"
            defaultValue={task?.priority ?? 'medium'}
            className={selectClass}
          >
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {canAssign && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="client_visible"
            defaultChecked={task?.client_visible ?? false}
            className="mt-0.5 size-4"
          />
          <span>
            Visible to the client
            <span className="block text-xs text-muted-foreground">
              Off by default. The client sees the task and its status, not who it&apos;s assigned to.
            </span>
          </span>
        </label>
      )}

      <div className="flex gap-2">
        <Button type="submit">{submitLabel}</Button>
        <Button asChild variant="outline">
          <Link href="/tasks">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}
