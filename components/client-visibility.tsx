import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canSetClientVisibility } from '@/lib/permissions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  setAssigneeVisibility,
  setTaskVisibility,
} from './client-visibility-actions'

/**
 * US-06: "Client visibility" panel for the project page.
 *
 * Use it with one line:  <ClientVisibility projectId={id} />
 *
 * Owners and managers see it; everyone else sees nothing. It loads its
 * own data, so the page doesn't need to pass anything but the project id.
 *
 * Tasks: each one can be switched between Internal and Visible to client.
 * Assignee: one switch for the whole project.
 * Messages and files are explained in a note, because they are already
 * controlled elsewhere (see the note text below).
 */
export default async function ClientVisibility({
  projectId,
}: {
  projectId: string
}) {
  const { membership } = await requireStaff()
  if (!canSetClientVisibility(membership.role)) return null

  const supabase = await createServerSupabase()

  const { data: project } = await supabase
    .from('projects')
    .select('id, show_assignee_to_client')
    .eq('id', projectId)
    .eq('org_id', membership.orgId)
    .maybeSingle()
  if (!project) return null

  const { data: tasks, error: tasksError } = await supabase
    .from('tasks')
    .select('id, title, status, client_visible')
    .eq('project_id', projectId)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('created_at', { ascending: true })

  const showAssignee = Boolean(project.show_assignee_to_client)

  return (
    <section
      id="client-visibility"
      className="space-y-5 rounded-lg border border-border p-6"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Client visibility</h2>
        <p className="text-sm text-muted-foreground">
          Everything is internal by default. The client only sees what you
          switch on here.
        </p>
      </div>

      {/* Assignee names */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4">
        <div className="space-y-1">
          <p className="text-sm font-medium">Show who is assigned</p>
          <p className="text-sm text-muted-foreground">
            Clients see the name of the person on each visible task.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={showAssignee ? 'secondary' : 'outline'}>
            {showAssignee ? 'Visible to client' : 'Internal'}
          </Badge>
          <form action={setAssigneeVisibility}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="show" value={String(!showAssignee)} />
            <Button type="submit" size="sm" variant="outline">
              {showAssignee ? 'Hide names' : 'Show names'}
            </Button>
          </form>
        </div>
      </div>

      {/* Tasks */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Tasks</h3>

        {tasksError ? (
          <p className="text-sm text-destructive">Could not load tasks.</p>
        ) : !tasks || tasks.length === 0 ? (
          <p className="rounded-lg border border-border p-6 text-sm text-muted-foreground">
            No tasks in this project yet.
          </p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-1">
                  <p className="font-medium">{task.title}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {task.status.replaceAll('_', ' ')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={task.client_visible ? 'secondary' : 'outline'}>
                    {task.client_visible ? 'Visible to client' : 'Internal'}
                  </Badge>
                  <form action={setTaskVisibility}>
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <input
                      type="hidden"
                      name="visible"
                      value={String(!task.client_visible)}
                    />
                    <Button type="submit" size="sm" variant="outline">
                      {task.client_visible ? 'Make internal' : 'Show to client'}
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Messages and files */}
      <div className="space-y-1 rounded-md bg-muted p-4 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Messages:</span> each
          message is Internal unless you untick &ldquo;Internal&rdquo; when
          posting it in Messages.
        </p>
        <p>
          <span className="font-medium text-foreground">Files:</span> clients
          only see a deliverable after you send it for review. Drafts stay
          internal.
        </p>
      </div>
    </section>
  )
}
