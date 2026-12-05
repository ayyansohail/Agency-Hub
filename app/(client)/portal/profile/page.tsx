import { requireClient } from '@/lib/auth'
import { ProfileForm } from '@/components/profile-form'

/**
 * My profile — client portal (FR-AUTH-11, wireframe page 9).
 * A client sees and edits only their own details (NFR-SEC-09).
 */
export default async function PortalProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { user } = await requireClient()
  const { error, saved } = await searchParams

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My profile</h1>
        <p className="text-sm text-muted-foreground">
          Your name, contact number and timezone
        </p>
      </div>

      <ProfileForm
        user={user}
        returnTo="/portal/profile"
        error={error}
        saved={saved}
      />
    </div>
  )
}
