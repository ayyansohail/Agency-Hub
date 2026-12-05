import type { createServerSupabase } from '@/lib/supabase'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Sends a draft version to the client (US-13, FR-DEL-03, FR-DEL-04).
 *
 * Not a server action itself — the two actions that submit (from the
 * deliverables list, and straight after an upload) both call this, so the
 * rules live in one place:
 *
 *   - only a draft can be submitted; a submitted version never changes
 *   - an earlier version still waiting for review is marked superseded,
 *     so the client only ever reviews the newest one
 *   - the clients on the project get an email (US-20, immediate)
 *
 * Returns an error message, or null on success.
 */
export async function submitVersion(
  supabase: Supabase,
  userId: string,
  versionId: string
): Promise<string | null> {
  const { data: version } = await supabase
    .from('deliverable_versions')
    .select(
      'id, version_no, approval_status, deliverable_id, deliverables(id, title, project_id, projects(name))'
    )
    .eq('id', versionId)
    .single()

  if (!version) return 'That version was not found'
  if (version.approval_status !== 'draft') {
    return 'Only a draft can be sent for review'
  }

  const deliverable: any = version.deliverables

  const { error } = await supabase
    .from('deliverable_versions')
    .update({
      approval_status: 'submitted',
      submitted_at: new Date().toISOString(),
      submitted_by: userId,
    })
    .eq('id', versionId)
    .eq('approval_status', 'draft')

  if (error) return 'Could not send this version for review'

  await supabase
    .from('deliverable_versions')
    .update({ approval_status: 'superseded' })
    .eq('deliverable_id', version.deliverable_id)
    .eq('approval_status', 'submitted')
    .neq('id', versionId)

  // Tell the client. A failed email never undoes the submission.
  const { data: recipients } = await supabase.rpc('project_client_emails', {
    p_project: deliverable?.project_id,
  })

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const link = `${siteUrl}/portal/deliverables/${version.deliverable_id}`
  const title = escapeHtml(deliverable?.title ?? 'A deliverable')
  const project = escapeHtml(deliverable?.projects?.name ?? 'your project')

  for (const row of (recipients ?? []) as { email: string }[]) {
    await sendEmail({
      to: row.email,
      subject: `Ready for your review: ${deliverable?.title ?? 'deliverable'} v${version.version_no}`,
      html: emailLayout(`
        <p style="margin:0 0 12px;font-size:16px;font-weight:600;">${title} · v${version.version_no}</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">
          A new version for ${project} is ready for your review. You can approve it
          or ask for changes.
        </p>
        ${emailButton('Review now', link)}
      `),
    })
  }

  return null
}
