import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canManageClients } from '@/lib/permissions'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export default async function ClientDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    saved?: string
    error?: string
  }>
}) {
  const { membership } = await requireStaff()
  const { id } = await params
  const messages = await searchParams
  const supabase = await createServerSupabase()

  const mayManage = canManageClients(membership.role)

  const { data: client, error: clientError } = await supabase
    .from('client_companies')
    .select(
      'id, company_name, contact_email, contact_phone, is_archived, created_at'
    )
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (clientError) {
    throw new Error('Could not load the client company')
  }

  if (!client) {
    notFound()
  }

  const { data: projects, error: projectsError } = await supabase
    .from('projects')
    .select('id, name, status, due_date, is_archived')
    .eq('client_id', client.id)
    .eq('org_id', membership.orgId)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">

      <Button asChild variant="ghost" size="sm">
        <Link href="/clients">
          Back to clients
        </Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="space-y-2">

          <h1 className="text-2xl font-semibold tracking-tight">
            {client.company_name}
          </h1>

          <Badge
            variant={
              client.is_archived ? 'outline' : 'secondary'
            }
          >
            {client.is_archived ? 'Archived' : 'Active'}
          </Badge>

        </div>

        {mayManage && !client.is_archived && (
          <Button asChild variant="outline">
            <Link href={`/clients/${client.id}/edit`}>
              Edit company
            </Link>
          </Button>
        )}

      </div>

      {messages.saved && (
        <p
          role="status"
          className="rounded-md border border-border bg-muted px-3 py-2 text-sm"
        >
          {messages.saved}
        </p>
      )}

      {messages.error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {messages.error}
        </p>
      )}

      <div className="rounded-lg border border-border p-6 space-y-4">

        <h2 className="text-lg font-semibold">
          Company information
        </h2>

        <div className="grid gap-6 sm:grid-cols-2">

          <div>
            <p className="text-sm text-muted-foreground">
              Company name
            </p>
            <p className="font-medium break-words">
              {client.company_name}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              Contact email
            </p>
            <p className="font-medium break-words">
              {client.contact_email ?? 'Not provided'}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              Contact phone
            </p>
            <p className="font-medium">
              {client.contact_phone ?? 'Not provided'}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              Created on
            </p>
            <p className="font-medium">
              {new Date(client.created_at).toLocaleDateString('en-GB')}
            </p>
          </div>

        </div>

      </div>

      <div className="space-y-4">

        <h2 className="text-lg font-semibold">
          Projects
        </h2>

        {projectsError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 p-6 text-sm text-destructive"
          >
            Could not load associated projects.
          </div>
        ) : !projects?.length ? (
          <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
            No projects associated with this company yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">

            <Table>

              <TableHeader>
                <TableRow>
                  <TableHead>Project name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due date</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>

                {projects.map((project) => (
                  <TableRow key={project.id}>

                    <TableCell className="font-medium">
                      {project.name}
                    </TableCell>

                    <TableCell>
                      <Badge variant="secondary">
                        {project.is_archived
                          ? 'Archived'
                          : project.status.replaceAll('_', ' ')}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      {project.due_date
                        ? new Date(
                            `${project.due_date}T00:00:00Z`
                          ).toLocaleDateString('en-GB', {
                            timeZone: 'UTC',
                          })
                        : 'Not set'}
                    </TableCell>

                  </TableRow>
                ))}

              </TableBody>

            </Table>

          </div>
        )}

      </div>

    </div>
  )
}