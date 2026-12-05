import { requireStaff } from '@/lib/auth'
import { ProfileForm } from '@/components/profile-form'

/** My profile — agency workspace (FR-AUTH-11, wireframe page 8). */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { user } = await requireStaff()
  const { error, saved } = await searchParams

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My profile</h1>
        <p className="text-sm text-muted-foreground">
          Your name, contact number and timezone
        </p>
      </div>

      <ProfileForm user={user} returnTo="/profile" error={error} saved={saved} />
    </div>
  )
}
