'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireClient } from '@/lib/auth'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Records the client's decision on one version, then tells the agency
 * (US-15, US-16, US-20).
 *
 * The decision itself goes through review_version() in the database
 * (009_review.sql), which checks the version is still waiting for review
 * and that this client is on the project, and writes the decision and the
 * new state together.
 */
async function decide(formData: FormData, decision: 'approved' | 'changes_requested') {
  const { user } = await requireClient()

  const deliverableId = String(formData.get('deliverableId') ?? '')
  const versionId = String(formData.get('versionId') ?? '')
  const note = String(formData.get('note') ?? '').trim()
  const back = (key: 'error' | 'saved', message: string): never =>
    redirect(`/portal/deliverables/${deliverableId}?${key}=${encodeURIComponent(message)}`)

  if (decision === 'changes_requested' && !note) {
    back('error', 'Please say what needs to change')
  }

  const supabase = await createServerSupabase()

  const { error } = await supabase.rpc('review_version', {
    p_version: versionId,
    p_decision: decision,
    p_note: note || null,
  })

  if (error) back('error', error.message)

  // Tell the agency: whoever submitted it, plus owners and managers.
  // A failed email never undoes the decision.
  const [{ data: recipients }, { data: version }] = await Promise.all([
    supabase.rpc('version_agency_emails', { p_version: versionId }),
    supabase
      .from('deliverable_versions')
      .select('version_no, deliverables(title, projects(name))')
      .eq('id', versionId)
      .single(),
  ])

  const d: any = version?.deliverables
  const title = d?.title ?? 'A deliverable'
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const link = `${siteUrl}/deliverables/${deliverableId}`
  const who = escapeHtml(user.fullName || 'The client')
  const what = `${escapeHtml(title)} v${version?.version_no ?? ''}`

  const subject =
    decision === 'approved'
      ? `Approved: ${title} v${version?.version_no ?? ''}`
      : `Changes requested: ${title} v${version?.version_no ?? ''}`

  const body =
    decision === 'approved'
      ? `<p style="margin:0 0 20px;font-size:14px;line-height:1.6;">${who} approved ${what}${
          d?.projects?.name ? ` for ${escapeHtml(d.projects.name)}` : ''
        }.</p>`
      : `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">${who} asked for changes to ${what}:</p>
         <p style="margin:0 0 20px;font-size:14px;line-height:1.6;padding:12px;background:#f5f5f5;border-radius:6px;white-space:pre-wrap;">${escapeHtml(note)}</p>`

  for (const row of (recipients ?? []) as { email: string }[]) {
    await sendEmail({
      to: row.email,
      subject,
      html: emailLayout(`${body}${emailButton('Open deliverable', link)}`),
    })
  }

  back(
    'saved',
    decision === 'approved'
      ? 'Approved. The agency has been told.'
      : 'Changes requested. The agency has been told.'
  )
}

export async function approveVersion(formData: FormData) {
  await decide(formData, 'approved')
}

export async function requestChanges(formData: FormData) {
  await decide(formData, 'changes_requested')
}
