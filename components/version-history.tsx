import { VersionStatus } from '@/components/version-status'
import { formatBytes } from '@/lib/storage'

/**
 * Full version history of one deliverable (US-17, FR-DEL-10, wireframe
 * pages 19 and 21).
 *
 * Every version newest first, with who submitted it and when, its note,
 * its files, and every review decision with its note. Used on the agency
 * deliverable page and on the client review page. What each side receives
 * is decided by the database, not here: a client's query never returns
 * drafts or their files (FR-DEL-06), so this component simply shows what
 * it is given.
 */

export type HistoryVersion = {
  id: string
  version_no: number
  approval_status: string
  submission_note: string | null
  submitted_at: string | null
  created_at: string
  submitter: { full_name: string | null } | null
  version_files: {
    id: string
    file_name: string
    storage_path: string
    size_bytes: number | null
  }[]
  approvals: {
    id: string
    decision: 'approved' | 'changes_requested'
    note: string | null
    created_at: string
    actor: { full_name: string | null } | null
  }[]
}

/**
 * The select string that fills HistoryVersion. Shared so both pages ask
 * for exactly the same shape.
 */
export const HISTORY_SELECT =
  'id, version_no, approval_status, submission_note, submitted_at, created_at, ' +
  'submitter:profiles(full_name), ' +
  'version_files(id, file_name, storage_path, size_bytes), ' +
  'approvals(id, decision, note, created_at, actor:profiles(full_name))'

function formatDateTime(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function VersionHistory({
  versions,
  links,
  audience,
}: {
  versions: HistoryVersion[]
  /** storage_path → short-lived download link */
  links: Map<string, string>
  audience: 'agency' | 'client'
}) {
  const sorted = [...versions].sort((a, b) => b.version_no - a.version_no)

  if (sorted.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-sm font-medium">No versions yet</p>
        <p className="text-sm text-muted-foreground">
          {audience === 'client'
            ? 'Versions sent to you for review will appear here.'
            : 'Upload the first version to start the history.'}
        </p>
      </div>
    )
  }

  return (
    <ol className="space-y-3">
      {sorted.map((v) => {
        const decisions = [...(v.approvals ?? [])].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )

        return (
          <li key={v.id} className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Version {v.version_no}</p>
              <VersionStatus status={v.approval_status} audience={audience} />
            </div>

            <p className="text-xs text-muted-foreground">
              {v.submitted_at
                ? `Sent for review ${formatDateTime(v.submitted_at)}`
                : `Uploaded ${formatDateTime(v.created_at)} · not sent yet`}
              {v.submitter?.full_name ? ` · by ${v.submitter.full_name}` : ''}
            </p>

            {v.submission_note && (
              <p className="whitespace-pre-wrap text-sm">{v.submission_note}</p>
            )}

            {v.version_files?.length > 0 && (
              <ul className="divide-y divide-border rounded-md border border-border text-sm">
                {v.version_files.map((f) => {
                  const href = links.get(f.storage_path)
                  return (
                    <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="truncate">{f.file_name}</span>
                      <span className="flex shrink-0 items-center gap-3 text-muted-foreground">
                        {formatBytes(f.size_bytes)}
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-foreground hover:underline"
                          >
                            Open
                          </a>
                        ) : null}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}

            {decisions.map((d) => (
              <div key={d.id} className="rounded-md bg-muted px-3 py-2 text-sm">
                <p className="font-medium">
                  {d.decision === 'approved' ? 'Approved' : 'Changes requested'}
                  <span className="font-normal text-muted-foreground">
                    {' · '}
                    {d.actor?.full_name ?? 'Client'} · {formatDateTime(d.created_at)}
                  </span>
                </p>
                {d.note && <p className="whitespace-pre-wrap pt-1">{d.note}</p>}
              </div>
            ))}
          </li>
        )
      })}
    </ol>
  )
}
