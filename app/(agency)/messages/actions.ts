'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireMembership } from '@/lib/auth'

/**
 * Posts a message to a project (US-18). Shared by the agency and the
 * client portal.
 *
 * A client's message is always visible to both sides — a client can't
 * post an internal message. The messages_insert policy also checks that
 * the author can see the project.
 */
export async function postMessage(formData: FormData) {
  const { user, membership } = await requireMembership()

  const isClient = membership.role === 'client'
  const returnTo = isClient ? '/portal/messages' : '/messages'
  const projectId = String(formData.get('projectId') ?? '')
  const body = String(formData.get('body') ?? '').trim()
  const internal = !isClient && formData.get('internal') === 'on'

  const back = (extra = '') =>
    redirect(`${returnTo}?project=${encodeURIComponent(projectId)}${extra}`)

  if (!body) back(`&error=${encodeURIComponent('Write a message first')}`)

  const supabase = await createServerSupabase()
  const { error } = await supabase.from('messages').insert({
    org_id: membership.orgId,
    project_id: projectId,
    author_id: user.id,
    body: body.slice(0, 4000),
    internal_only: internal,
  })

  if (error) back(`&error=${encodeURIComponent('Could not send your message')}`)
  back()
}
