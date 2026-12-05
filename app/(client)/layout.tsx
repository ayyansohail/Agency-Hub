import { requireClient } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { logout } from '@/app/login/actions'
import { PortalNav } from '@/components/portal-nav'

/**
 * Client portal shell (US-03, EIR-UI-02).
 *
 * Wraps every page under app/(client)/. requireClient() sends signed-out
 * users to /login, users with no phone number to /complete-profile, and
 * agency staff to /dashboard — so no portal page needs to repeat that.
 *
 * The portal carries the agency's name and accent colour, not the
 * AgencyHub brand: to the client this is their agency's portal.
 */
export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { membership } = await requireClient()
  const supabase = await createServerSupabase()

  const { data: org } = await supabase
    .from('organizations')
    .select('name, accent_color')
    .eq('id', membership.orgId)
    .single()

  const agencyName = org?.name ?? membership.orgName
  const accent = org?.accent_color ?? undefined

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div
          className="h-1 w-full"
          style={accent ? { backgroundColor: accent } : undefined}
        />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-3">
          <span className="text-sm font-semibold tracking-tight">{agencyName}</span>
          <form action={logout}>
            <button
              type="submit"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Sign out
            </button>
          </form>
        </div>
        <div className="mx-auto max-w-5xl px-1">
          <PortalNav />
        </div>
      </header>

      <main className="flex-1 px-4 py-6 lg:py-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  )
}
