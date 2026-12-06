import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canManageClients } from '@/lib/permissions'
import { Button } from '@/components/ui/button'

import ClientForm from '../../client-form'
import { updateClient, archiveClient } from '../../actions'

export default async function EditClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    error?: string
  }>
}) {
  const { membership } = await requireStaff()

  if (!canManageClients(membership.role)) {
    redirect('/clients')
  }

  const { id } = await params
  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const { data: client, error: clientError } = await supabase
    .from('client_companies')
    .select(
      'id, company_name, contact_email, contact_phone, is_archived'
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

  if (client.is_archived) {
    redirect(`/clients/${id}`)
  }

  return (
    <div className="space-y-6">

      <Button asChild variant="ghost" size="sm">
        <Link href={`/clients/${client.id}`}>
          Back to company
        </Link>
      </Button>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Edit client company
        </h1>

        <p className="text-sm text-muted-foreground">
          Update information for {client.company_name}.
        </p>
      </div>

      <div className="rounded-lg border border-border p-6">

        <ClientForm
          client={client}
          action={updateClient}
          error={error}
        />

      </div>

      <div className="space-y-4 rounded-lg border border-destructive/30 p-6">

        <div>
          <h2 className="text-lg font-semibold text-destructive">
            Archive company
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Archiving this company removes it from the active
            client list. Existing records and project history
            will be preserved.
          </p>
        </div>

        <form action={archiveClient} className="space-y-4">

          <input
            type="hidden"
            name="id"
            value={client.id}
          />

          <label className="flex items-start gap-2 text-sm">

            <input
              type="checkbox"
              name="confirm_archive"
              value="yes"
              required
              className="mt-1 h-4 w-4"
            />

            <span>
              I confirm that I want to archive
              {' '}{client.company_name}.
            </span>

          </label>

          <Button type="submit" variant="destructive">
            Archive company
          </Button>

        </form>

      </div>

    </div>
  )
}