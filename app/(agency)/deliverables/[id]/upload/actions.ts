'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canUploadDeliverable } from '@/lib/permissions'
import { ALLOWED_TYPES, MAX_FILE_BYTES, MAX_VERSION_BYTES } from '@/lib/storage'
import { submitVersion } from '../../submit-version'

export type UploadedFile = {
  path: string
  name: string
  type: string
  size: number
}

/**
 * Records a new version once its files are in storage (US-12, FR-DEL-01/02).
 *
 * The browser uploads the files straight to Supabase Storage first: files
 * up to 25 MB are too large to pass through a server action, especially
 * on Vercel. This action then checks what was uploaded and writes the
 * version and its file rows.
 *
 * Version numbers go up by one and are never reused or overwritten. The
 * database's unique (deliverable_id, version_no) rule backs that up.
 */
export async function finalizeVersion(input: {
  deliverableId: string
  note: string
  files: UploadedFile[]
  submit: boolean
}): Promise<{ error: string }> {
  const { user, membership } = await requireStaff()
  if (!canUploadDeliverable(membership.role)) {
    return { error: 'You can’t upload deliverables' }
  }

  const { deliverableId, files } = input
  const note = input.note.trim()

  if (files.length === 0) return { error: 'Add at least one file' }

  // Re-check everything the browser claimed.
  const prefix = `${membership.orgId}/${deliverableId}/`
  let total = 0
  for (const file of files) {
    if (!file.path.startsWith(prefix)) return { error: 'A file was uploaded to the wrong place' }
    if (file.size > MAX_FILE_BYTES) return { error: `${file.name} is over 25 MB` }
    if (!ALLOWED_TYPES.includes(file.type)) return { error: `${file.name} isn’t an allowed file type` }
    total += file.size
  }
  if (total > MAX_VERSION_BYTES) return { error: 'A version can be at most 100 MB in total' }

  const supabase = await createServerSupabase()

  const { data: deliverable } = await supabase
    .from('deliverables')
    .select('id, org_id, deliverable_versions(version_no)')
    .eq('id', deliverableId)
    .eq('org_id', membership.orgId)
    .single()

  if (!deliverable) return { error: 'That deliverable was not found' }

  const nextNo =
    Math.max(0, ...(deliverable.deliverable_versions ?? []).map((v: any) => v.version_no)) + 1

  const { data: version, error: versionError } = await supabase
    .from('deliverable_versions')
    .insert({
      org_id: membership.orgId,
      deliverable_id: deliverableId,
      version_no: nextNo,
      submitted_by: user.id,
      submission_note: note || null,
      approval_status: 'draft',
    })
    .select('id')
    .single()

  if (versionError || !version) {
    return { error: 'Could not save the version. Someone may have uploaded at the same time — try again.' }
  }

  const { error: filesError } = await supabase.from('version_files').insert(
    files.map((file) => ({
      org_id: membership.orgId,
      version_id: version.id,
      storage_path: file.path,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
    }))
  )

  if (filesError) return { error: 'The version was created but its files could not be recorded' }

  if (input.submit) {
    const problem = await submitVersion(supabase, user.id, version.id)
    if (problem) {
      redirect(`/deliverables?error=${encodeURIComponent(`v${nextNo} saved as a draft, but: ${problem}`)}`)
    }
    redirect(`/deliverables?saved=${encodeURIComponent(`v${nextNo} sent to the client for review`)}`)
  }

  redirect(`/deliverables?saved=${encodeURIComponent(`v${nextNo} saved as a draft`)}`)
}
