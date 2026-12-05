import Link from 'next/link'
import { requestReset } from './actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** Forgot password (FR-AUTH-02). */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>
}) {
  const { error, sent } = await searchParams

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-border p-8">
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight">AgencyHub</p>
          <h1 className="text-lg font-semibold tracking-tight">Reset your password</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a link to set a new one.
          </p>
        </div>

        {error && (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {sent ? (
          <div className="space-y-4">
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
              If that email has an account, a reset link is on its way. It works
              once and expires in one hour. Check your spam folder if it
              doesn&apos;t arrive.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">Back to login</Link>
            </Button>
          </div>
        ) : (
          <form action={requestReset} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="name@example.com"
                autoComplete="email"
                required
                autoFocus
              />
            </div>
            <Button type="submit" className="w-full">
              Send reset link
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{' '}
          <Link href="/login" className="text-foreground hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
