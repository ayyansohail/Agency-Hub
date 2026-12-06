import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import ProjectForm from '../project-form'
import { createProject } from '../actions'

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { membership } = await requireStaff()

  if (
    membership.role !== 'owner' &&
    membership.role !== 'manager'
  ) {
    redirect('/projects')
  }

  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const { data: companies, error: loadError } = await supabase
    .from('client_companies')
    .select('id, company_name')
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('company_name')

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/projects">Back to projects</Link>
      </Button>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create project
        </h1>

        <p className="text-sm text-muted-foreground">
          Create a new project for a client company.
        </p>
      </div>

      {loadError ? (
        <p className="text-sm text-destructive">
          Could not load client companies.
        </p>
      ) : (
        <div className="rounded-lg border p-6">
          {!companies?.length && (
            <p className="mb-4 text-sm text-muted-foreground">
              Create an active client company before creating a project.
              {' '}
              <Link href="/clients/new" className="underline">
                Create client
              </Link>
            </p>
          )}

          <ProjectForm
            companies={companies ?? []}
            action={createProject}
            error={error}
          />
        </div>
      )}
    </div>
  )
}