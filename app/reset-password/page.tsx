import Link from 'next/link'
import { getCurrentUser } from '@/lib/auth'
import { setNewPassword } from './actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * Set a new password (FR-AUTH-02).
 * Reached from the reset email, which signs the user in for this purpose.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const user = await getCurrentUser()
  const { error } = await searchParams

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-border p-8">
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight">AgencyHub</p>
          <h1 className="text-lg font-semibold tracking-tight">Choose a new password</h1>
          {user && (
            <p className="text-sm text-muted-foreground">For {user.email}</p>
          )}
        </div>

        {!user ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This page only works from the link in your reset email, and the
              link may have expired.
            </p>
            <Button asChild className="w-full">
              <Link href="/forgot-password">Request a new link</Link>
            </Button>
          </div>
        ) : (
          <>
            {error && (
              <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <form action={setNewPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="At least 10 characters"
                  autoComplete="new-password"
                  minLength={10}
                  required
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirm new password</Label>
                <Input
                  id="confirm"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                Save new password
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
