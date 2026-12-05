import type { CurrentUser } from '@/lib/auth'
import { updateProfile } from '@/app/(agency)/profile/actions'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * My profile form (FR-AUTH-11, wireframe pages 8 and 9).
 *
 * Used by both the agency profile and the client portal profile, so the
 * two never drift apart. Email is shown but not editable: it is the login.
 */

const TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
]

export function ProfileForm({
  user,
  returnTo,
  error,
  saved,
}: {
  user: CurrentUser
  returnTo: '/profile' | '/portal/profile'
  error?: string
  saved?: string
}) {
  const timezones = user.timezone && !TIMEZONES.includes(user.timezone)
    ? [user.timezone, ...TIMEZONES]
    : TIMEZONES

  return (
    <div className="max-w-md space-y-6">
      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
          {saved}
        </p>
      )}

      <form action={updateProfile} className="space-y-4">
        <input type="hidden" name="returnTo" value={returnTo} />

        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            name="fullName"
            defaultValue={user.fullName ?? ''}
            autoComplete="name"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={user.email} disabled readOnly />
          <p className="text-xs text-muted-foreground">
            Your email is your login and can&apos;t be changed here.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone number</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={user.phone ?? ''}
            placeholder="+92 300 1234567"
            autoComplete="tel"
            minLength={7}
            maxLength={20}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="timezone">Timezone</Label>
          <select
            id="timezone"
            name="timezone"
            defaultValue={user.timezone ?? 'Asia/Karachi'}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <Button type="submit">Save changes</Button>
      </form>
    </div>
  )
}
