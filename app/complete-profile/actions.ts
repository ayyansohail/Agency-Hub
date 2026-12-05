'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page. Every page here is dynamic,
// so the redirect alone renders fresh data.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { getLandingPath, requireSignedIn } from '@/lib/auth'
import { checkPhone } from '@/lib/validation'

/** FR-AUTH-13: an existing account adds its phone number, then continues. */
export async function savePhone(formData: FormData) {
  const user = await requireSignedIn()

  const result = checkPhone(formData.get('phone'))
  if (!result.ok) {
    redirect(`/complete-profile?error=${encodeURIComponent(result.error)}`)
  }

  const supabase = await createServerSupabase()
  const { error } = await supabase
    .from('profiles')
    .update({ phone: result.phone })
    .eq('id', user.id)

  if (error) {
    redirect(
      `/complete-profile?error=${encodeURIComponent('Could not save your number. Please try again.')}`
    )
  }

  const destination = await getLandingPath()
  redirect(destination)
}
