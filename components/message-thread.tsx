import { postMessage } from '@/app/(agency)/messages/actions'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { LiveRefresh } from '@/components/live-refresh'

/**
 * One project's message thread with a reply box (US-18, FR-COM-02/03,
 * wireframe page 27).
 *
 * Used by the agency Messages page and the client portal Messages page.
 * Agency staff get an "Internal" option, ticked by default — visibility
 * defaults to internal, so nothing reaches a client unless someone chooses
 * to share it. Internal messages never reach a client: RLS filters them
 * out before they leave the database (BR-02).
 */

export type ThreadMessage = {
  id: string
  body: string
  internal_only: boolean
  created_at: string
  author_id: string
  author: { full_name: string | null } | null
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function MessageThread({
  projectId,
  messages,
  currentUserId,
  clientIds,
  audience,
}: {
  projectId: string
  messages: ThreadMessage[]
  currentUserId: string
  /** user ids of client accounts, to label who is who */
  clientIds: Set<string>
  audience: 'agency' | 'client'
}) {

  return (
    <div className="space-y-4">
      {/* new messages appear without refreshing */}
      <LiveRefresh projectId={projectId} />
      {messages.length === 0 ? (
        <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
          No messages on this project yet.
        </div>
      ) : (
        <ol className="space-y-3">
          {messages.map((m) => {
            const mine = m.author_id === currentUserId
            const isClient = clientIds.has(m.author_id)
            return (
              <li
                key={m.id}
                className={
                  'max-w-[85%] space-y-1 rounded-lg border p-3 ' +
                  (mine ? 'ml-auto border-foreground/20 bg-muted' : 'border-border') +
                  (m.internal_only ? ' border-dashed' : '')
                }
              >
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {mine ? 'You' : (m.author?.full_name ?? 'Someone')}
                  </span>
                  {isClient ? ' · client' : audience === 'client' ? ' · agency' : ''}
                  {' · '}
                  {formatDateTime(m.created_at)}
                  {m.internal_only && (
                    <span className="font-medium text-foreground"> · Internal</span>
                  )}
                </p>
                <p className="whitespace-pre-wrap text-sm">{m.body}</p>
              </li>
            )
          })}
        </ol>
      )}

      <form action={postMessage} className="space-y-2 rounded-lg border border-border p-3">
        <input type="hidden" name="projectId" value={projectId} />
        <Textarea
          name="body"
          rows={3}
          required
          maxLength={4000}
          placeholder={audience === 'client' ? 'Message the agency team' : 'Write a message'}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {audience === 'agency' ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="internal" defaultChecked className="size-4" />
              Internal — team only, the client won&apos;t see it
            </label>
          ) : (
            <span className="text-xs text-muted-foreground">The agency team will see this.</span>
          )}
          <Button type="submit">Send</Button>
        </div>
      </form>
    </div>
  )
}
