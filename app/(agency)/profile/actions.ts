'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page. Every page here is dynamic,
// so the redirect alone renders fresh data.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireUser } from '@/lib/auth'
import { checkPhone } from '@/lib/validation'

/**
 * Saves the signed-in user's own name, phone and timezone (FR-AUTH-11).
 * Shared by the agency profile (/profile) and the client portal profile
 * (/portal/profile); the form's hidden returnTo says where to come back.
 */
export async function updateProfile(formData: FormData) {
  const user = await requireUser()

  const returnTo =
    formData.get('returnTo') === '/portal/profile' ? '/portal/profile' : '/profile'
  const back = (key: 'error' | 'saved', message: string) =>
    redirect(`${returnTo}?${key}=${encodeURIComponent(message)}`)

  const fullName = String(formData.get('fullName') ?? '').trim()
  const timezone = String(formData.get('timezone') ?? '').trim()

  if (!fullName) back('error', 'Your name is required')

  const phoneCheck = checkPhone(formData.get('phone'))
  if (!phoneCheck.ok) back('error', phoneCheck.error)
  const phone = phoneCheck.ok ? phoneCheck.phone : ''

  const supabase = await createServerSupabase()
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: fullName, phone, timezone: timezone || null })
    .eq('id', user.id)

  if (error) back('error', 'Could not save your changes. Please try again.')
  back('saved', 'Changes saved')
}
