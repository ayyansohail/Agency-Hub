import { Badge } from '@/components/ui/badge'

/**
 * One label per deliverable version state, used on the agency
 * deliverables list, the client review page and version history, so the
 * same state always reads the same way.
 *
 * `clientLabel` is what a client sees: from their side a submitted
 * version is waiting on them, not "with client".
 */
const STATES: Record<
  string,
  { label: string; clientLabel: string; tone: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  draft: { label: 'Draft', clientLabel: 'Draft', tone: 'outline' },
  submitted: { label: 'With client', clientLabel: 'Awaiting your review', tone: 'secondary' },
  changes_requested: { label: 'Changes requested', clientLabel: 'Changes requested', tone: 'destructive' },
  approved: { label: 'Approved', clientLabel: 'Approved', tone: 'default' },
  superseded: { label: 'Superseded', clientLabel: 'Replaced by a newer version', tone: 'outline' },
}

export function VersionStatus({
  status,
  audience = 'agency',
}: {
  status: string
  audience?: 'agency' | 'client'
}) {
  const state = STATES[status]
  if (!state) return <Badge variant="outline">{status}</Badge>
  return (
    <Badge variant={state.tone}>
      {audience === 'client' ? state.clientLabel : state.label}
    </Badge>
  )
}
