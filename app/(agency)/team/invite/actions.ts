'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { randomBytes } from 'node:crypto'
import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canInviteUsers, INVITABLE_ROLES, ROLE_LABELS, type MemberRole } from '@/lib/permissions'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

function back(message: string): never {
  redirect(`/team/invite?error=${encodeURIComponent(message)}`)
}

/** Basic shape check; Supabase checks the address properly at signup. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Creates an invitation and emails the link (US-02, FR-AUTH-03, BR-03).
 *
 * Only owners and managers may invite; the invitations insert policy
 * enforces the same rule in the database. If the email fails, the
 * invitation still exists and its link is shown on the Team page, so the
 * owner can send it another way.
 */
export async function createInvitation(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canInviteUsers(membership.role)) {
    back('Only an owner or project manager can invite people')
  }

  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const role = String(formData.get('role') ?? '') as MemberRole
  const clientIdRaw = String(formData.get('clientId') ?? '').trim()

  if (!EMAIL_PATTERN.test(email)) back('Enter a valid email address')
  if (!INVITABLE_ROLES.includes(role)) back('Choose a role')

  // The database requires a client company for a client, and none for
  // anyone else (client_role_requires_company), so check it here first.
  const clientId = role === 'client' ? clientIdRaw : null
  if (role === 'client' && !clientId) back('Choose which client company they belong to')

  const supabase = await createServerSupabase()

  let companyName: string | null = null
  if (clientId) {
    const { data: company } = await supabase
      .from('client_companies')
      .select('company_name')
      .eq('id', clientId)
      .eq('org_id', membership.orgId)
      .single()
    if (!company) back('That client company was not found')
    companyName = company.company_name
  }

  // One live invitation per person: cancel any earlier pending one, so an
  // old link stops working when a new one is sent.
  await supabase
    .from('invitations')
    .update({ status: 'revoked' })
    .eq('org_id', membership.orgId)
    .eq('email', email)
    .eq('status', 'pending')

  const token = randomBytes(24).toString('base64url')

  const { error } = await supabase.from('invitations').insert({
    org_id: membership.orgId,
    email,
    role,
    client_id: clientId,
    token,
    invited_by: user.id,
  })

  if (error) back('Could not create the invitation. Please try again.')

  // NEXT_PUBLIC_SITE_URL is localhost on a laptop and the Vercel address
  // on the live site, so the link always points at the right place.
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  const link = `${siteUrl}/invite/${token}`

  const agency = escapeHtml(membership.orgName)
  const inviter = escapeHtml(user.fullName || 'Someone')
  const roleText = escapeHtml(
    ROLE_LABELS[role] + (companyName ? ` for ${companyName}` : '')
  )

  const result = await sendEmail({
    to: email,
    subject: `You're invited to join ${membership.orgName} on AgencyHub`,
    html: emailLayout(`
      <p style="margin:0 0 12px;font-size:16px;font-weight:600;">Join ${agency}</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">
        ${inviter} has invited you to ${agency} as ${roleText}.
        Accept to create your account.
      </p>
      ${emailButton('Accept invitation', link)}
      <p style="margin:20px 0 0;font-size:12px;color:#8a8a8a;line-height:1.6;">
        This link works once and expires in 7 days. If the button doesn't work,
        copy this address into your browser:<br>${link}
      </p>
    `),
  })

  const message = result.ok
    ? `Invitation sent to ${email}`
    : `Invitation created, but the email could not be sent. Copy the link below and send it to ${email} yourself.`

  redirect(`/team?${result.ok ? 'saved' : 'error'}=${encodeURIComponent(message)}`)
}
