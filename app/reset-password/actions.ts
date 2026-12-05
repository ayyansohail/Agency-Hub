'use server'

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { getLandingPath, requireSignedIn } from '@/lib/auth'

function back(message: string): never {
  redirect(`/reset-password?error=${encodeURIComponent(message)}`)
}

/** Sets the new password, then continues into the app (FR-AUTH-02). */
export async function setNewPassword(formData: FormData) {
  await requireSignedIn()

  const password = String(formData.get('password') ?? '')
  const confirm = String(formData.get('confirm') ?? '')

  // NFR-SEC-06: at least ten characters.
  if (password.length < 10) back('Password must be at least 10 characters')
  if (password !== confirm) back('The two passwords don’t match')

  const supabase = await createServerSupabase()
  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    back(
      /different from the old/i.test(error.message)
        ? 'Choose a password you haven’t used before'
        : 'Could not update your password. Request a new link and try again.'
    )
  }

  // A user without a phone number is sent on to /complete-profile from here.
  redirect(await getLandingPath())
}
