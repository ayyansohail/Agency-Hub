'use server'

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'

/**
 * Sends a password reset link (FR-AUTH-02).
 *
 * Supabase sends the email itself, through the SMTP settings in the
 * Supabase dashboard. The page always says the same thing whether or not
 * the address has an account, so nobody can use this form to find out who
 * is registered.
 */
export async function requestReset(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  if (!email) redirect('/forgot-password?error=Enter your email address')

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const supabase = await createServerSupabase()

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/reset-password`,
  })

  // Only a rate limit is worth telling the user about; anything else gets
  // the same neutral answer.
  if (error && /rate limit|too many/i.test(error.message)) {
    redirect(
      `/forgot-password?error=${encodeURIComponent('Too many requests. Wait a few minutes and try again.')}`
    )
  }

  redirect('/forgot-password?sent=1')
}
