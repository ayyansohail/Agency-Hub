import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getActiveMembership, requireSignedIn } from '@/lib/auth'
import { landingPathForRole } from '@/lib/permissions'
import { logout } from '@/app/login/actions'
import { Button } from '@/components/ui/button'

/**
 * Shown to a signed-in user who belongs to no agency — for example after
 * being deactivated (FR-AUTH-06), or an account whose registration did not
 * finish.
 */
export default async function NoAgencyPage() {
  await requireSignedIn()

  const membership = await getActiveMembership()
  if (membership) redirect(landingPathForRole(membership.role))

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-4 rounded-lg border border-border p-8 text-center">
        <p className="text-sm font-semibold tracking-tight">AgencyHub</p>
        <h1 className="text-lg font-semibold tracking-tight">
          You&apos;re not part of an agency
        </h1>
        <p className="text-sm text-muted-foreground">
          Ask your agency to send you an invitation, or create your own.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Button asChild>
            <Link href="/register">Create an agency</Link>
          </Button>
          <form action={logout}>
            <Button type="submit" variant="outline" className="w-full">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
