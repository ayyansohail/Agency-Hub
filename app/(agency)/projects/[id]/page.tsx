import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import ProjectMembers from '../project-members'
import ClientVisibility from '@/components/client-visibility'

const STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'On hold',
  completed: 'Completed',
  archived: 'Archived',
}

export default async function ProjectDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; error?: string }>
}) {
  const { membership } = await requireStaff()
  const { id } = await params
  const messages = await searchParams
  const supabase = await createServerSupabase()

  const mayManage =
    membership.role === 'owner' || membership.role === 'manager'

  const { data: project, error } = await supabase
    .from('projects')
    .select(
      'id, name, client_id, description, status, start_date, due_date, included_revision_rounds, meeting_link, is_archived'
    )
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (error) throw new Error('Could not load project')
  if (!project) notFound()

  const { data: company } = await supabase
    .from('client_companies')
    .select('id, company_name')
    .eq('id', project.client_id)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  const { data: tasks, error: tasksError } = await supabase
    .from('tasks')
    .select('id, title, status, due_date')
    .eq('project_id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('due_date', { ascending: true })

  let meetingUrl: string | null = null

  if (project.meeting_link) {
    try {
      const url = new URL(project.meeting_link)

      if (['http:', 'https:'].includes(url.protocol)) {
        meetingUrl = url.href
      }
    } catch {
      meetingUrl = null
    }
  }

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/projects">Back to projects</Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {project.name}
          </h1>

          <Badge variant="secondary">
            {project.is_archived
              ? 'Archived'
              : STATUS_LABELS[project.status]}
          </Badge>
        </div>

        {mayManage && !project.is_archived && (
          <Button asChild variant="outline">
            <Link href={`/projects/${id}/edit`}>Edit project</Link>
          </Button>
        )}
      </div>

      {messages.saved && (
        <p role="status" className="rounded-md border bg-muted p-3 text-sm">
          {messages.saved}
        </p>
      )}

      {messages.error && (
        <p role="alert" className="text-sm text-destructive">
          {messages.error}
        </p>
      )}

      <div className="space-y-5 rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Project information</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Client company</p>

            {company ? (
              <Link
                href={`/clients/${company.id}`}
                className="font-medium hover:underline"
              >
                {company.company_name}
              </Link>
            ) : (
              <p>Unknown</p>
            )}
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Revision rounds</p>
            <p>{project.included_revision_rounds}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Start date</p>
            <p>{project.start_date ?? 'Not set'}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Deadline</p>
            <p>{project.due_date ?? 'Not set'}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Meeting</p>

            {meetingUrl ? (
              <a
                href={meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline"
              >
                Open meeting link
              </a>
            ) : (
              <p>Not provided</p>
            )}
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Description</p>

          <p className="mt-1 whitespace-pre-wrap text-sm">
            {project.description ?? 'No description provided.'}
          </p>
        </div>
      </div>
    
    <ProjectMembers projectId={id} />

    {/* US-06: what the client can see (owners and managers only) */}
    <ClientVisibility projectId={id} />
    
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Project tasks</h2>

        {tasksError ? (
          <p className="text-sm text-destructive">
            Could not load tasks.
          </p>
        ) : !tasks?.length ? (
          <p className="rounded-lg border p-6 text-sm text-muted-foreground">
            No tasks in this project yet.
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {tasks.map(task => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <span className="font-medium">{task.title}</span>

                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">
                    {task.due_date ?? 'No deadline'}
                  </span>

                  <Badge variant="secondary">
                    {task.status.replaceAll('_', ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}

        <Button asChild variant="outline">
          <Link href="/tasks">Open tasks</Link>
        </Button>
      </div>
    </div>
  )
}