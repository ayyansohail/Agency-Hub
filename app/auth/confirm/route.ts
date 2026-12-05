import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createServerSupabase } from '@/lib/supabase'

/**
 * Where links in Supabase's emails land (password reset, FR-AUTH-02).
 *
 * Handles both shapes Supabase can send:
 *   ?token_hash=…&type=recovery   — from the customised email template;
 *                                   works in any browser
 *   ?code=…                       — from the default template; must be
 *                                   opened in the browser that asked for it
 *
 * Either way it signs the user in for this one purpose, then sends them to
 * `next` (only paths on this site are allowed).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const code = url.searchParams.get('code')

  const nextParam = url.searchParams.get('next') ?? '/reset-password'
  const next =
    nextParam.startsWith('/') && !nextParam.startsWith('//') && !nextParam.startsWith('/\\')
      ? nextParam
      : '/reset-password'

  const supabase = await createServerSupabase()

  let ok = false
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    ok = !error
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    ok = !error
  }

  const target = ok
    ? new URL(next, url.origin)
    : new URL('/forgot-password?error=That link has expired or was already used. Request a new one.', url.origin)

  return NextResponse.redirect(target)
}
