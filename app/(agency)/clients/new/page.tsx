import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { canManageClients } from '@/lib/permissions'
import { Button } from '@/components/ui/button'

import ClientForm from '../client-form'
import { createClient } from '../actions'

export default async function NewClientPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string
  }>
}) {
  const { membership } = await requireStaff()

  if (!canManageClients(membership.role)) {
    redirect('/clients')
  }

  const { error } = await searchParams

  return (
    <div className="space-y-6">

      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/clients">
            Back to clients
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create client company
        </h1>

        <p className="text-sm text-muted-foreground">
          Add a new client company to your agency.
        </p>
      </div>

      <div className="rounded-lg border border-border p-6">
        <ClientForm
          action={createClient}
          error={error}
        />
      </div>

    </div>
  )
}