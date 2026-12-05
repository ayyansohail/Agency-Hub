import Link from 'next/link'
import { createServerSupabase } from '@/lib/supabase'
import { logout } from '@/app/login/actions'
import { ROLE_LABELS, type MemberRole } from '@/lib/permissions'
import { acceptAsSignedIn, createAccountAndAccept } from './actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * Accept invitation (US-03, FR-AUTH-03/04/05, wireframe pages 5 and 6).
 *
 * Three cases:
 *   1. The link is bad, expired, used or cancelled → explain, no form
 *   2. Signed in already → one Accept button (or a note if it's the
 *      wrong account)
 *   3. Not signed in → create the account here, or log in first
 */

type Invitation = {
  org_name: string
  role: MemberRole
  email: string
  status: string
  client_company: string | null
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-border p-8">
        <p className="text-sm font-semibold tracking-tight">AgencyHub</p>
        {children}
      </div>
    </div>
  )
}

const DEAD_LINK: Record<string, { title: string; body: string }> = {
  missing: {
    title: 'This link isn’t valid',
    body: 'Check that you opened the full link from your email.',
  },
  expired: {
    title: 'This invitation has expired',
    body: 'Invitations last 7 days. Ask the person who invited you to send a new one.',
  },
  accepted: {
    title: 'This invitation has already been used',
    body: 'If it was you, log in to continue.',
  },
  revoked: {
    title: 'This invitation was cancelled',
    body: 'Ask the person who invited you if you think this is a mistake.',
  },
}

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { token } = await params
  const { error } = await searchParams
  const supabase = await createServerSupabase()

  const [{ data: rows }, { data: { user } }] = await Promise.all([
    supabase.rpc('get_invitation', { p_token: token }),
    supabase.auth.getUser(),
  ])
  const invitation = (rows?.[0] ?? null) as Invitation | null

  // ---- 1. dead link --------------------------------------------------
  if (!invitation || invitation.status !== 'pending') {
    const state = DEAD_LINK[invitation?.status ?? 'missing'] ?? DEAD_LINK.missing
    return (
      <Card>
        <div className="space-y-2">
          <h1 className="text-lg font-semibold tracking-tight">{state.title}</h1>
          <p className="text-sm text-muted-foreground">{state.body}</p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Go to login</Link>
        </Button>
      </Card>
    )
  }

  const roleLabel = ROLE_LABELS[invitation.role]
  const heading = (
    <div className="space-y-1">
      <h1 className="text-lg font-semibold tracking-tight">
        Join {invitation.org_name}
      </h1>
      <p className="text-sm text-muted-foreground">
        You&apos;ve been invited as {roleLabel}
        {invitation.client_company ? ` for ${invitation.client_company}` : ''}.
      </p>
    </div>
  )
  const errorBox = error ? (
    <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
      {error}
    </p>
  ) : null

  // ---- 2. already signed in -----------------------------------------
  if (user) {
    const sameEmail = user.email?.toLowerCase() === invitation.email.toLowerCase()
    return (
      <Card>
        {heading}
        {errorBox}
        {sameEmail ? (
          <form action={acceptAsSignedIn}>
            <input type="hidden" name="token" value={token} />
            <Button type="submit" className="w-full">
              Accept invitation
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You&apos;re signed in as {user.email}, but this invitation is for{' '}
              {invitation.email}. Sign out, then open the link again.
            </p>
            <form action={logout}>
              <Button type="submit" variant="outline" className="w-full">
                Sign out
              </Button>
            </form>
          </div>
        )}
      </Card>
    )
  }

  // ---- 3. not signed in: create account ------------------------------
  return (
    <Card>
      {heading}
      {errorBox}

      <form action={createAccountAndAccept} className="space-y-4">
        <input type="hidden" name="token" value={token} />

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={invitation.email} disabled readOnly />
        </div>

        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" autoComplete="name" required />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone number</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            placeholder="+92 300 1234567"
            autoComplete="tel"
            minLength={7}
            maxLength={20}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Create password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="At least 10 characters"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </div>

        <Button type="submit" className="w-full">
          Accept and create account
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
          className="text-foreground hover:underline"
        >
          Log in to accept
        </Link>
      </p>
    </Card>
  )
}
