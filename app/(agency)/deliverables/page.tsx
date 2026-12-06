import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canSubmitForReview, canUploadDeliverable } from '@/lib/permissions'
import { createDeliverable, submitForReview } from './actions'

import { VersionStatus } from '@/components/version-status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/**
 * Deliverables — agency side (US-12, US-13).
 *
 * Every deliverable in the agency, its newest version and that version's
 * state, with the two actions staff need: upload a new version, and send a
 * draft to the client. Full version history per deliverable is Hadi's
 * page at /deliverables/[id] (US-17).
 */

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export default async function DeliverablesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { membership } = await requireStaff()
  const { error, saved } = await searchParams
  const supabase = await createServerSupabase()

  const [{ data: deliverables }, { data: projects }] = await Promise.all([
    supabase
      .from('deliverables')
      .select(
        'id, title, created_at, projects(id, name), deliverable_versions(id, version_no, approval_status, submitted_at)'
      )
      .eq('org_id', membership.orgId)
      .order('created_at', { ascending: false }),
    supabase
      .from('projects')
      .select('id, name')
      .eq('org_id', membership.orgId)
      .eq('is_archived', false)
      .order('name'),
  ])

  const canUpload = canUploadDeliverable(membership.role)
  const canSubmit = canSubmitForReview(membership.role)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Deliverables</h1>
        <p className="text-sm text-muted-foreground">
          Work you share with clients, one version at a time
        </p>
      </div>

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">{saved}</p>
      )}

      {canUpload && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">New deliverable</h2>
          <form
            action={createDeliverable}
            className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1">
              <label htmlFor="title" className="text-sm font-medium">Name</label>
              <Input id="title" name="title" placeholder="Brand guidelines" required />
            </div>
            <div className="flex-1 space-y-1">
              <label htmlFor="projectId" className="text-sm font-medium">Project</label>
              <select id="projectId" name="projectId" required defaultValue="" className={selectClass}>
                <option value="" disabled>Choose a project</option>
                {(projects ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <Button type="submit">Add and upload</Button>
          </form>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">All deliverables</h2>

        {!deliverables || deliverables.length === 0 ? (
          <div className="rounded-lg border border-border p-10 text-center">
            <p className="text-sm font-medium">No deliverables yet</p>
            <p className="text-sm text-muted-foreground">
              Add one above, then upload its first version.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Deliverable</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Latest</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliverables.map((d: any) => {
                  const versions = [...(d.deliverable_versions ?? [])].sort(
                    (a: any, b: any) => b.version_no - a.version_no
                  )
                  const latest = versions[0]

                  return (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">
                        <Link href={`/deliverables/${d.id}`} className="hover:underline">
                          {d.title}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{d.projects?.name ?? '—'}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {latest ? `v${latest.version_no}` : 'Nothing yet'}
                      </TableCell>
                      <TableCell>
                        {latest ? <VersionStatus status={latest.approval_status} /> : '—'}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {canSubmit && latest?.approval_status === 'draft' && (
                            <form action={submitForReview}>
                              <input type="hidden" name="versionId" value={latest.id} />
                              <Button type="submit" size="sm">
                                Send v{latest.version_no} for review
                              </Button>
                            </form>
                          )}
                          {canUpload && (
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/deliverables/${d.id}/upload`}>Upload new version</Link>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
