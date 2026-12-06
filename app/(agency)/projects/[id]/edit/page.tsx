import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import ProjectForm from '../../project-form'
import { updateProject, archiveProject } from '../../actions'

export default async function EditProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { membership } = await requireStaff()

  if (
    membership.role !== 'owner' &&
    membership.role !== 'manager'
  ) {
    redirect('/projects')
  }

  const { id } = await params
  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const { data: project, error: loadError } = await supabase
    .from('projects')
    .select(
      'id, client_id, name, description, status, start_date, due_date, included_revision_rounds, meeting_link, is_archived'
    )
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (loadError) throw new Error('Could not load project')
  if (!project) notFound()

  if (project.is_archived) {
    redirect(`/projects/${id}`)
  }

  const { data: companies } = await supabase
    .from('client_companies')
    .select('id, company_name')
    .eq('id', project.client_id)
    .eq('org_id', membership.orgId)

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href={`/projects/${id}`}>Back to project</Link>
      </Button>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Edit project
        </h1>

        <p className="text-sm text-muted-foreground">
          Update information for {project.name}.
        </p>
      </div>

      <div className="rounded-lg border p-6">
        <ProjectForm
          project={project}
          companies={companies ?? []}
          action={updateProject}
          error={error}
        />
      </div>

      <div className="space-y-4 rounded-lg border border-destructive/30 p-6">
        <h2 className="text-lg font-semibold text-destructive">
          Archive project
        </h2>

        <p className="text-sm text-muted-foreground">
          Archiving removes this project from the active project list.
          Existing tasks, deliverables and approval history are preserved.
        </p>

        <form action={archiveProject} className="space-y-4">
          <input type="hidden" name="id" value={project.id} />

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="confirm_archive"
              value="yes"
              required
              className="mt-1 h-4 w-4"
            />

            <span>
              I confirm that I want to archive {project.name}.
            </span>
          </label>

          <Button type="submit" variant="destructive">
            Archive project
          </Button>
        </form>
      </div>
    </div>
  )
}