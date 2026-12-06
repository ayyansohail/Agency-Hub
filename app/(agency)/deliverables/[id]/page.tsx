import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canSubmitForReview, canUploadDeliverable } from '@/lib/permissions'
import { signedUrls } from '@/lib/storage'
import { HISTORY_SELECT, VersionHistory, type HistoryVersion } from '@/components/version-history'
import { submitForReview } from '../actions'

import { Button } from '@/components/ui/button'

/**
 * Deliverable — agency side (US-17, FR-DEL-09, FR-DEL-10, wireframe page 23).
 *
 * Full history including drafts, plus the revision-rounds notice: once the
 * client has asked for changes more times than the project's agreed number
 * of included rounds, agency users see a warning. Clients never see it.
 */
export default async function DeliverablePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { membership } = await requireStaff()
  const { id } = await params
  const { error, saved } = await searchParams
  const supabase = await createServerSupabase()

  const { data: deliverable } = await supabase
    .from('deliverables')
    .select(
      `id, title, projects(id, name, included_revision_rounds), deliverable_versions(${HISTORY_SELECT})`
    )
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .single()

  if (!deliverable) notFound()

  const versions = (deliverable.deliverable_versions ?? []) as unknown as HistoryVersion[]
  const project = deliverable.projects as any
  const latest = [...versions].sort((a, b) => b.version_no - a.version_no)[0]

  const rounds = versions.filter((v) => v.approval_status === 'changes_requested').length
  const included = project?.included_revision_rounds ?? 3
  const overRounds = rounds > included

  const links = await signedUrls(
    supabase,
    versions.flatMap((v) => v.version_files.map((f) => f.storage_path))
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/deliverables" className="text-sm text-muted-foreground hover:text-foreground">
            ← Deliverables
          </Link>
          <h1 className="pt-2 text-2xl font-semibold tracking-tight">{deliverable.title}</h1>
          <p className="text-sm text-muted-foreground">
            {project?.name ?? ''} · {rounds} of {included} included revision rounds used
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canSubmitForReview(membership.role) && latest?.approval_status === 'draft' && (
            <form action={submitForReview}>
              <input type="hidden" name="versionId" value={latest.id} />
              <Button type="submit">Send v{latest.version_no} for review</Button>
            </form>
          )}
          {canUploadDeliverable(membership.role) && (
            <Button asChild variant="outline">
              <Link href={`/deliverables/${deliverable.id}/upload`}>Upload new version</Link>
            </Button>
          )}
        </div>
      </div>

      {overRounds && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
          <span className="font-medium">Over the included revision rounds.</span> The client has
          asked for changes {rounds} times; the project includes {included}. Agree any extra
          rounds with the client. Only agency staff see this notice.
        </p>
      )}

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">{saved}</p>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Version history</h2>
        <VersionHistory versions={versions} links={links} audience="agency" />
      </section>
    </div>
  )
}
