import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canManageClients } from '@/lib/permissions'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string
    status?: string
    saved?: string
    error?: string
  }>
}) {
  const { membership } = await requireStaff()
  const filters = await searchParams
  const supabase = await createServerSupabase()

  const mayManage = canManageClients(membership.role)
  const search = filters.search?.trim() ?? ''
  const status = filters.status ?? 'active'

  let query = supabase
    .from('client_companies')
    .select(
      'id, company_name, contact_email, contact_phone, is_archived, created_at'
    )
    .eq('org_id', membership.orgId)
    .order('company_name', { ascending: true })

  if (status === 'archived') {
    query = query.eq('is_archived', true)
  } else if (status !== 'all') {
    query = query.eq('is_archived', false)
  }

  if (search) {
    query = query.ilike('company_name', `%${search}%`)
  }

  const { data, error } = await query
  const clients = data ?? []

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Clients
          </h1>

          <p className="text-sm text-muted-foreground">
            View and manage your agency's client companies.
          </p>
        </div>

        {mayManage && (
          <Button asChild>
            <Link href="/clients/new">
              New client
            </Link>
          </Button>
        )}
      </div>

      {filters.saved && (
        <p
          role="status"
          className="rounded-md border border-border bg-muted px-3 py-2 text-sm"
        >
          {filters.saved}
        </p>
      )}

      {filters.error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {filters.error}
        </p>
      )}

      <form className="flex flex-wrap items-center gap-2">

        <Input
          name="search"
          placeholder="Search companies..."
          defaultValue={search}
          className="w-full sm:w-64"
          aria-label="Search client companies"
        />

        <select
          name="status"
          defaultValue={status}
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          aria-label="Company status"
        >
          <option value="active">Active companies</option>
          <option value="archived">Archived companies</option>
          <option value="all">All companies</option>
        </select>

        <Button type="submit" variant="outline">
          Apply
        </Button>

        <Link
          href="/clients"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Clear
        </Link>

      </form>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 p-6 text-sm text-destructive"
        >
          Could not load client companies. Please try again.
        </div>
      ) : clients.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center">

          <p className="text-sm text-muted-foreground">
            No client companies found.
          </p>

          {mayManage && !search && status === 'active' && (
            <Button asChild className="mt-4">
              <Link href="/clients/new">
                Create client company
              </Link>
            </Button>
          )}

        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company name</TableHead>
                <TableHead>Contact email</TableHead>
                <TableHead>Contact phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {clients.map((client) => (
                <TableRow key={client.id}>

                  <TableCell>
                    <Link
                      href={`/clients/${client.id}`}
                      className="font-medium hover:underline"
                    >
                      {client.company_name}
                    </Link>
                  </TableCell>

                  <TableCell className="text-sm">
                    {client.contact_email ?? '—'}
                  </TableCell>

                  <TableCell className="text-sm">
                    {client.contact_phone ?? '—'}
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant={
                        client.is_archived
                          ? 'outline'
                          : 'secondary'
                      }
                    >
                      {client.is_archived
                        ? 'Archived'
                        : 'Active'}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-2">

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                      >
                        <Link href={`/clients/${client.id}`}>
                          View
                        </Link>
                      </Button>

                      {mayManage && !client.is_archived && (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                        >
                          <Link
                            href={`/clients/${client.id}/edit`}
                          >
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

      {!error && (
        <p className="text-xs text-muted-foreground">
          {clients.length} client {clients.length === 1 ? 'company' : 'companies'} found
        </p>
      )}

    </div>
  )
}