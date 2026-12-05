import { redirect } from 'next/navigation'
import { getLandingPath, requireSignedIn } from '@/lib/auth'
import { logout } from '@/app/login/actions'
import { savePhone } from './actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * Complete your profile (FR-AUTH-13, wireframe page 7).
 *
 * Every protected page sends an account with no phone number here, via
 * requireUser(). There is no navigation and no skip: the only ways out are
 * saving a valid number or signing out.
 */
export default async function CompleteProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const user = await requireSignedIn()

  // Already complete — nothing to do here.
  if (!user.phoneMissing) redirect(await getLandingPath())

  const { error } = await searchParams

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-border p-8">
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight">AgencyHub</p>
          <h1 className="text-lg font-semibold tracking-tight">One more thing</h1>
          <p className="text-sm text-muted-foreground">
            We now need a contact number for every account. Please add yours to
            continue.
          </p>
        </div>

        {error && (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <form action={savePhone} className="space-y-4">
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
              autoFocus
            />
          </div>

          <Button type="submit" className="w-full">
            Save and continue
          </Button>
        </form>

        <form action={logout} className="text-center">
          <button
            type="submit"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Sign out instead
          </button>
        </form>
      </div>
    </div>
  )
}
