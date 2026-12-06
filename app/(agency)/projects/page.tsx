import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  in_review: 'In review',
  blocked: 'On hold',
  completed: 'Completed',
  archived: 'Archived',
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string
    status?: string
    client?: string
    saved?: string
    error?: string
  }>
}) {
  const { membership } = await requireStaff()
  const supabase = await createServerSupabase()
  const filters = await searchParams

  const mayManage =
    membership.role === 'owner' || membership.role === 'manager'

  const search = filters.search?.trim() ?? ''
  const status = filters.status ?? 'active'

  const { data: companies, error: companiesError } = await supabase
    .from('client_companies')
    .select('id, company_name')
    .eq('org_id', membership.orgId)
    .order('company_name')

  const companyNames = new Map(
    (companies ?? []).map(c => [c.id, c.company_name])
  )

  let query = supabase
    .from('projects')
    .select('id, name, client_id, status, start_date, due_date, is_archived')
    .eq('org_id', membership.orgId)
    .order('created_at', { ascending: false })

  if (status === 'archived') {
    query = query.eq('is_archived', true)
  } else if (status !== 'all') {
    query = query.eq('is_archived', false)

    if (status in STATUS_LABELS) {
      query = query.eq('status', status)
    }
  }

  if (search) {
    query = query.ilike('name', `%${search}%`)
  }

  if (
    filters.client &&
    companyNames.has(filters.client)
  ) {
    query = query.eq('client_id', filters.client)
  }

  const { data, error } = await query
  const projects = data ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Projects
          </h1>
          <p className="text-sm text-muted-foreground">
            View and manage your agency&apos;s projects.
          </p>
        </div>

        {mayManage && (
          <Button asChild>
            <Link href="/projects/new">New project</Link>
          </Button>
        )}
      </div>

      {filters.saved && (
        <p role="status" className="rounded-md border bg-muted p-3 text-sm">
          {filters.saved}
        </p>
      )}

      {filters.error && (
        <p role="alert" className="text-sm text-destructive">
          {filters.error}
        </p>
      )}

      <form className="flex flex-wrap items-center gap-2">
        <Input
          name="search"
          defaultValue={search}
          placeholder="Search projects..."
          className="w-full sm:w-64"
          aria-label="Search projects"
        />

        <select
          name="status"
          defaultValue={status}
          className="h-9 rounded-md border bg-background px-3 text-sm"
          aria-label="Project status"
        >
          <option value="active">Active projects</option>
          <option value="all">All projects</option>

          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        <select
          name="client"
          defaultValue={filters.client ?? ''}
          className="h-9 rounded-md border bg-background px-3 text-sm"
          aria-label="Client company"
        >
          <option value="">All clients</option>

          {(companies ?? []).map(c => (
            <option key={c.id} value={c.id}>{c.company_name}</option>
          ))}
        </select>

        <Button type="submit" variant="outline">Apply</Button>

        <Link href="/projects" className="text-sm text-muted-foreground">
          Clear
        </Link>
      </form>

      {error || companiesError ? (
        <p className="rounded-lg border p-6 text-sm text-destructive">
          Could not load projects.
        </p>
      ) : projects.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          No projects found.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project name</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {projects.map(project => (
                <TableRow key={project.id}>
                  <TableCell>
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium hover:underline"
                    >
                      {project.name}
                    </Link>
                  </TableCell>

                  <TableCell>
                    {companyNames.get(project.client_id) ?? 'Unknown'}
                  </TableCell>

                  <TableCell>
                    <Badge variant="secondary">
                      {project.is_archived
                        ? 'Archived'
                        : STATUS_LABELS[project.status]}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    {project.due_date ?? 'Not set'}
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/projects/${project.id}`}>View</Link>
                      </Button>

                      {mayManage && !project.is_archived && (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/projects/${project.id}/edit`}>
                            Edit
                          </Link>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {projects.length} projects found
      </p>
    </div>
  )
}