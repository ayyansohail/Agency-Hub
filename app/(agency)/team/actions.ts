'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page. Every page here is dynamic,
// so the redirect alone renders fresh data.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canManageMembers } from '@/lib/permissions'
import { checkPhone } from '@/lib/validation'

function back(key: 'error' | 'saved', message: string): never {
  redirect(`/team?${key}=${encodeURIComponent(message)}`)
}

/**
 * An Agency Owner changes another member's phone number (FR-AUTH-11).
 * The database function set_member_phone() checks again that the caller
 * owns the agency, so this cannot be bypassed from the browser.
 */
export async function updateMemberPhone(formData: FormData) {
  const { membership } = await requireStaff()
  if (!canManageMembers(membership.role)) {
    back('error', 'Only the agency owner can change phone numbers')
  }

  const userId = String(formData.get('userId') ?? '')
  const result = checkPhone(formData.get('phone'))
  if (!result.ok) back('error', result.error)

  const supabase = await createServerSupabase()
  const { error } = await supabase.rpc('set_member_phone', {
    p_org: membership.orgId,
    p_user: userId,
    p_phone: result.phone,
  })

  if (error) back('error', error.message)
  back('saved', 'Phone number updated')
}
