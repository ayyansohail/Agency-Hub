'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canSubmitForReview, canUploadDeliverable } from '@/lib/permissions'
import { submitVersion } from './submit-version'

function back(key: 'error' | 'saved', message: string): never {
  redirect(`/deliverables?${key}=${encodeURIComponent(message)}`)
}

/** Adds a deliverable to a project, ready for its first upload. */
export async function createDeliverable(formData: FormData) {
  const { membership } = await requireStaff()
  if (!canUploadDeliverable(membership.role)) back('error', 'You can’t add deliverables')

  const title = String(formData.get('title') ?? '').trim()
  const projectId = String(formData.get('projectId') ?? '')
  if (!title) back('error', 'Give the deliverable a name')
  if (!projectId) back('error', 'Choose a project')

  const supabase = await createServerSupabase()

  const { data: project } = await supabase
    .from('projects')
    .select('id, org_id')
    .eq('id', projectId)
    .eq('org_id', membership.orgId)
    .single()
  if (!project) back('error', 'That project was not found')

  const { data: created, error } = await supabase
    .from('deliverables')
    .insert({ org_id: membership.orgId, project_id: projectId, title })
    .select('id')
    .single()

  if (error || !created) back('error', 'Could not add the deliverable')

  // Straight to the upload screen for its first version.
  redirect(`/deliverables/${created.id}/upload`)
}

/** "Submit for review" button on the deliverables list (US-13). */
export async function submitForReview(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canSubmitForReview(membership.role)) back('error', 'You can’t submit for review')

  const supabase = await createServerSupabase()
  const problem = await submitVersion(supabase, user.id, String(formData.get('versionId') ?? ''))

  if (problem) back('error', problem)
  back('saved', 'Sent to the client for review')
}
