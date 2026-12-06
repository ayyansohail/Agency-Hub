import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireClient } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { signedUrls } from '@/lib/storage'
import { HISTORY_SELECT, VersionHistory, type HistoryVersion } from '@/components/version-history'
import { approveVersion, requestChanges } from './actions'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/**
 * Client review (US-14, US-15, US-16, wireframe pages 24–26).
 *
 * The version waiting for review sits at the top with its files and the
 * two decisions; the full history follows. Built single-column so it works
 * on a phone (NFR-USA-02). RLS only ever returns this client's own
 * projects and never drafts (FR-DEL-06), so an id from another client or
 * agency simply finds nothing.
 */
export default async function ClientReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  await requireClient()
  const { id } = await params
  const { error, saved } = await searchParams
  const supabase = await createServerSupabase()

  const { data: deliverable } = await supabase
    .from('deliverables')
    .select(`id, title, projects(id, name), deliverable_versions(${HISTORY_SELECT})`)
    .eq('id', id)
    .single()

  if (!deliverable) notFound()

  const versions = (deliverable.deliverable_versions ?? []) as unknown as HistoryVersion[]
  const project = deliverable.projects as any
  const waiting = versions.find((v) => v.approval_status === 'submitted') ?? null

  const links = await signedUrls(
    supabase,
    versions.flatMap((v) => v.version_files.map((f) => f.storage_path))
  )

  return (
    <div className="space-y-8">
      <div>
        {project && (
          <Link
            href={`/portal/projects/${project.id}`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← {project.name}
          </Link>
        )}
        <h1 className="pt-2 text-2xl font-semibold tracking-tight">{deliverable.title}</h1>
      </div>

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">{saved}</p>
      )}

      {waiting ? (
        <section className="space-y-4 rounded-lg border-2 border-foreground/80 p-4 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">Waiting for your review</p>
            <h2 className="text-lg font-semibold">Version {waiting.version_no}</h2>
          </div>

          {waiting.submission_note && (
            <p className="whitespace-pre-wrap text-sm">{waiting.submission_note}</p>
          )}

          {waiting.version_files.length > 0 ? (
            <div className="grid gap-2">
              {waiting.version_files.map((f) => {
                const href = links.get(f.storage_path)
                return href ? (
                  <a
                    key={f.id}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-3 text-sm hover:bg-muted/50"
                  >
                    <span className="truncate">{f.file_name}</span>
                    <span className="shrink-0 font-medium">Open →</span>
                  </a>
                ) : (
                  <p key={f.id} className="rounded-md border border-border px-3 py-3 text-sm">
                    {f.file_name}
                  </p>
                )
              })}
              <p className="text-xs text-muted-foreground">
                File links expire after 15 minutes. Reload the page for fresh ones.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No files attached to this version.</p>
          )}

          <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <form action={approveVersion} className="space-y-2">
              <input type="hidden" name="deliverableId" value={deliverable.id} />
              <input type="hidden" name="versionId" value={waiting.id} />
              <p className="text-sm font-medium">Happy with it?</p>
              <p className="text-xs text-muted-foreground">
                Approving records that you accepted exactly version {waiting.version_no}.
              </p>
              <Button type="submit" className="w-full">
                Approve version {waiting.version_no}
              </Button>
            </form>

            <form action={requestChanges} className="space-y-2">
              <input type="hidden" name="deliverableId" value={deliverable.id} />
              <input type="hidden" name="versionId" value={waiting.id} />
              <Label htmlFor="note">Need changes?</Label>
              <Textarea
                id="note"
                name="note"
                rows={3}
                required
                placeholder="Tell the team exactly what to change"
              />
              <Button type="submit" variant="outline" className="w-full">
                Request changes
              </Button>
            </form>
          </div>
        </section>
      ) : (
        <div className="rounded-lg border border-border p-6 text-center">
          <p className="text-sm font-medium">Nothing waiting for you here</p>
          <p className="text-sm text-muted-foreground">
            When the team sends a new version, it will appear at the top of this page.
          </p>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">History</h2>
        <VersionHistory versions={versions} links={links} audience="client" />
      </section>
    </div>
  )
}
