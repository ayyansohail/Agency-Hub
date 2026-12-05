'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { landingPathForRole, type MemberRole } from '@/lib/permissions'
import { checkPhone } from '@/lib/validation'

function back(token: string, message: string): never {
  redirect(`/invite/${encodeURIComponent(token)}?error=${encodeURIComponent(message)}`)
}

// Takes the caller's client: right after signUp, that client is the one
// holding the new session.
async function acceptAndGo(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>,
  token: string
): Promise<never> {
  const { data: role, error } = await supabase.rpc('accept_invitation', {
    p_token: token,
  })
  if (error || !role) back(token, error?.message ?? 'Could not accept the invitation')
  redirect(landingPathForRole(role as MemberRole))
}

/**
 * New to AgencyHub: create the account, then accept (FR-AUTH-03).
 *
 * The email always comes from the invitation, never from the form, so
 * someone can't change it in the browser and join as another address.
 */
export async function createAccountAndAccept(formData: FormData) {
  const token = String(formData.get('token') ?? '')
  const fullName = String(formData.get('fullName') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!fullName) back(token, 'Your name is required')

  // NFR-SEC-06: at least ten characters.
  if (password.length < 10) back(token, 'Password must be at least 10 characters')

  // FR-AUTH-11, 12: phone number is required.
  const phoneCheck = checkPhone(formData.get('phone'))
  if (!phoneCheck.ok) back(token, phoneCheck.error)
  const phone = phoneCheck.ok ? phoneCheck.phone : ''

  const supabase = await createServerSupabase()

  const { data: rows } = await supabase.rpc('get_invitation', { p_token: token })
  const invitation = rows?.[0]
  if (!invitation) back(token, 'This invitation link is not valid')
  if (invitation.status !== 'pending') back(token, 'This invitation can no longer be used')

  const { data: signUp, error: signUpError } = await supabase.auth.signUp({
    email: invitation.email,
    password,
    // The signup trigger copies these into profiles.
    options: { data: { full_name: fullName, phone } },
  })

  if (signUpError) {
    if (/already registered|already exists/i.test(signUpError.message)) {
      back(token, 'You already have an account. Log in below to accept.')
    }
    back(token, signUpError.message)
  }

  if (!signUp.session) {
    back(token, 'Account created, but email confirmation is switched on in Supabase. Turn it off, or confirm your email first.')
  }

  await acceptAndGo(supabase, token)
}

/** Already signed in with the invited email: just accept (FR-AUTH-05). */
export async function acceptAsSignedIn(formData: FormData) {
  const token = String(formData.get('token') ?? '')
  const supabase = await createServerSupabase()
  await acceptAndGo(supabase, token)
}
