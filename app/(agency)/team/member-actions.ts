'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canManageMembers } from '@/lib/permissions'

/**
 * Member management (US-04). Owner only.
 *
 *  - changeMemberRole:  staff members can be moved between owner / manager / employee
 *  - deactivateMember:  sets is_active = false (nothing is deleted)
 *  - revokeInvitation:  sets a pending invitation's status to 'revoked'
 *
 * Every action re-checks the role, even though the buttons are hidden
 * from everyone except the owner.
 */

const STAFF_ROLES = ['owner', 'manager', 'employee']

function goTeam(kind: 'error' | 'saved', message: string): never {
  redirect(`/team?${kind}=${encodeURIComponent(message)}`)
}

const DB_HELP =
  'Could not save that change. If this keeps happening, ask Moiz to check the database permissions.'

export async function changeMemberRole(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canManageMembers(membership.role)) {
    goTeam('error', 'Only the agency owner can change roles')
  }

  const membershipId = String(formData.get('membershipId') ?? '')
  const role = String(formData.get('role') ?? '')
  if (!STAFF_ROLES.includes(role)) goTeam('error', 'Choose a valid role')

  const supabase = await createServerSupabase()
  const { data: target } = await supabase
    .from('memberships')
    .select('id, user_id, role')
    .eq('id', membershipId)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (!target) goTeam('error', 'That member was not found')
  if (target.user_id === user.id) goTeam('error', 'You cannot change your own role')
  if (target.role === 'client') goTeam('error', 'Client roles cannot be changed here')
  if (target.role === role) goTeam('saved', 'The role was already set')

  const { data: updated, error } = await supabase
    .from('memberships')
    .update({ role })
    .eq('id', target.id)
    .eq('org_id', membership.orgId)
    .select('id')

  if (error || !updated || updated.length === 0) goTeam('error', DB_HELP)
  goTeam('saved', 'Role updated')
}

export async function deactivateMember(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canManageMembers(membership.role)) {
    goTeam('error', 'Only the agency owner can deactivate members')
  }

  const membershipId = String(formData.get('membershipId') ?? '')
  const supabase = await createServerSupabase()
  const { data: target } = await supabase
    .from('memberships')
    .select('id, user_id')
    .eq('id', membershipId)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (!target) goTeam('error', 'That member was not found')
  if (target.user_id === user.id) goTeam('error', 'You cannot deactivate yourself')

  const { data: updated, error } = await supabase
    .from('memberships')
    .update({ is_active: false })
    .eq('id', target.id)
    .eq('org_id', membership.orgId)
    .select('id')

  if (error || !updated || updated.length === 0) goTeam('error', DB_HELP)
  goTeam('saved', 'Member deactivated')
}

export async function revokeInvitation(formData: FormData) {
  const { membership } = await requireStaff()
  if (!canManageMembers(membership.role)) {
    goTeam('error', 'Only the agency owner can revoke invitations')
  }

  const invitationId = String(formData.get('invitationId') ?? '')
  const supabase = await createServerSupabase()
  const { data: updated, error } = await supabase
    .from('invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId)
    .eq('org_id', membership.orgId)
    .eq('status', 'pending')
    .select('id')

  if (error || !updated || updated.length === 0) goTeam('error', DB_HELP)
  goTeam('saved', 'Invitation revoked')
}
