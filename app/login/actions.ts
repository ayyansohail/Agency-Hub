'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase'
import { getLandingPath } from '@/lib/auth'

/**
 * Where to go after login when the user came from a link, such as an
 * invitation. Only paths on this site are allowed — never a full URL — so
 * a crafted link can't bounce someone to another website.
 */
function safeNext(value: FormDataEntryValue | null): string | null {
  const path = String(value ?? '')
  const safe = path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')
  return safe ? path : null
}

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const next = safeNext(formData.get('next'))
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    redirect('/login?error=Enter your email and password')
  }

  const supabase = await createServerSupabase()

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    const keep = next ? `&next=${encodeURIComponent(next)}` : ''
    redirect(`/login?error=Those details did not match an account${keep}`)
  }

  // FR-AUTH-08: staff land on the dashboard, clients in their portal.
  // A user without a phone number is caught by requireUser() on arrival.
  const destination = next ?? (await getLandingPath())

  revalidatePath('/', 'layout')
  redirect(destination)
}

export async function logout() {
  const supabase = await createServerSupabase()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
