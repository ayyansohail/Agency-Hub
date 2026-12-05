import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canInviteUsers, INVITABLE_ROLES, ROLE_LABELS } from '@/lib/permissions'
import { createInvitation } from './actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * Invite member (US-02, FR-AUTH-03, BR-03).
 *
 * Owners and managers only. Picking Client needs a client company; for
 * any other role the company is ignored. No JavaScript is needed for that:
 * the action decides from the role.
 */

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { membership } = await requireStaff()
  if (!canInviteUsers(membership.role)) redirect('/team')

  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const { data: companies } = await supabase
    .from('client_companies')
    .select('id, company_name')
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('company_name')

  return (
    <div className="space-y-8">
      <div>
        <Link href="/team" className="text-sm text-muted-foreground hover:text-foreground">
          ← Team
        </Link>
        <h1 className="pt-2 text-2xl font-semibold tracking-tight">Invite member</h1>
        <p className="text-sm text-muted-foreground">
          They&apos;ll get an email with a link to join {membership.orgName}.
        </p>
      </div>

      <div className="max-w-md space-y-6">
        {error && (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <form action={createInvitation} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="name@example.com"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <select id="role" name="role" required defaultValue="" className={selectClass}>
              <option value="" disabled>
                Choose a role
              </option>
              {INVITABLE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="clientId">Client company</Label>
            <select id="clientId" name="clientId" defaultValue="" className={selectClass}>
              <option value="">— Only needed for a Client —</option>
              {(companies ?? []).map((company) => (
                <option key={company.id} value={company.id}>
                  {company.company_name}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Required when the role is Client. A client sees only their own
              company&apos;s projects.
            </p>
          </div>

          <div className="flex gap-2">
            <Button type="submit">Send invitation</Button>
            <Button asChild variant="outline">
              <Link href="/team">Cancel</Link>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
