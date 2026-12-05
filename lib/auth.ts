import { createServerSupabase } from './supabase'
import { redirect } from 'next/navigation'
import { landingPathForRole, type MemberRole } from './permissions'

export type CurrentUser = {
  id: string
  email: string
  fullName: string | null
  /** The user's own phone number, read through my_phone() (US-28). */
  phone: string | null
  /**
   * True when the user must add a phone number before going anywhere
   * (FR-AUTH-13). False if the number exists, or if it could not be read —
   * a database error must never lock everyone out.
   */
  phoneMissing: boolean
  avatarUrl: string | null
  timezone: string | null
  isPlatformAdmin: boolean
}

export type Membership = {
  id: string
  orgId: string
  orgName: string
  orgSlug: string
  role: MemberRole
  clientId: string | null
}

/** The signed-in user, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // profiles.phone is withheld from direct selects (006_phone.sql), so the
  // number comes from my_phone(). Never select('*') on profiles.
  const [{ data: profile }, phoneResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, avatar_url, timezone, is_platform_admin')
      .eq('id', user.id)
      .single(),
    supabase.rpc('my_phone'),
  ])

  const phone = (phoneResult.data as string | null) ?? null

  return {
    id: user.id,
    email: user.email ?? '',
    fullName: profile?.full_name ?? null,
    phone,
    phoneMissing: !phoneResult.error && !phone,
    avatarUrl: profile?.avatar_url ?? null,
    timezone: profile?.timezone ?? null,
    isPlatformAdmin: profile?.is_platform_admin ?? false,
  }
}

/** Every agency the signed-in user belongs to, with their role in each. */
export async function getMemberships(): Promise<Membership[]> {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  // Filter by user_id. RLS lets a member see EVERY membership in their
  // agency (the Team page needs that), so without this filter the first
  // row could be someone else's — and the app would take their role.
  const { data } = await supabase
    .from('memberships')
    .select('id, org_id, role, client_id, organizations(name, slug)')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (!data) return []

  return data.map((m: any) => ({
    id: m.id,
    orgId: m.org_id,
    orgName: m.organizations?.name ?? '',
    orgSlug: m.organizations?.slug ?? '',
    role: m.role as MemberRole,
    clientId: m.client_id,
  }))
}

/**
 * The membership for the agency the user is currently working in.
 * For now: their first active membership. Multi-agency switching
 * (FR-AUTH-10) can store a selected org in a cookie and read it here
 * without changing any caller.
 */
export async function getActiveMembership(): Promise<Membership | null> {
  const memberships = await getMemberships()
  return memberships[0] ?? null
}

/** Where this user should land: their role's home, or /no-agency. */
export async function getLandingPath(): Promise<string> {
  const membership = await getActiveMembership()
  return membership ? landingPathForRole(membership.role) : '/no-agency'
}

/**
 * Signed in, nothing else checked. Only for the few pages a user must
 * reach before their account is complete: /complete-profile and
 * /no-agency. Every other page uses requireUser() or stronger.
 */
export async function requireSignedIn(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

/**
 * Use at the top of any protected page. Redirects to /login if signed
 * out, and to /complete-profile if the account has no phone number yet
 * (FR-AUTH-13) — so every page behind it is blocked until one is saved.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await requireSignedIn()
  if (user.phoneMissing) redirect('/complete-profile')
  return user
}

/** Requires a signed-in user who belongs to an agency. */
export async function requireMembership(): Promise<{
  user: CurrentUser
  membership: Membership
}> {
  const user = await requireUser()
  const membership = await getActiveMembership()
  if (!membership) redirect('/no-agency')
  return { user, membership }
}

/** Requires agency staff — blocks client accounts. */
export async function requireStaff() {
  const { user, membership } = await requireMembership()
  if (membership.role === 'client') redirect('/portal')
  return { user, membership }
}

/** Requires a client account — sends agency staff to their dashboard. */
export async function requireClient() {
  const { user, membership } = await requireMembership()
  if (membership.role !== 'client') redirect('/dashboard')
  return { user, membership }
}

/** Requires owner or manager. */
export async function requireAdmin() {
  const { user, membership } = await requireMembership()
  if (membership.role !== 'owner' && membership.role !== 'manager') {
    redirect('/dashboard')
  }
  return { user, membership }
}

/** Requires a platform administrator. */
export async function requirePlatformAdmin(): Promise<CurrentUser> {
  const user = await requireUser()
  if (!user.isPlatformAdmin) redirect('/dashboard')
  return user
}
