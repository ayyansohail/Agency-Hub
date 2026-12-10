'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canSetClientVisibility } from '@/lib/permissions'

/**
 * US-06: what a client can see on a project.
 * Owners and managers only. Everything is internal by default (BR-07).
 *
 *  - setTaskVisibility:      tasks.client_visible
 *  - setAssigneeVisibility:  projects.show_assignee_to_client
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function back(projectId: string, kind: 'error' | 'saved', message: string): never {
  redirect(
    `/projects/${projectId}?${kind}=${encodeURIComponent(message)}#client-visibility`
  )
}

function readProjectId(formData: FormData): string {
  const projectId = String(formData.get('projectId') ?? '')
  if (!UUID.test(projectId)) redirect('/projects')
  return projectId
}

const DB_HELP =
  'Could not save that change. If this keeps happening, ask Moiz to check the database permissions.'

export async function setTaskVisibility(formData: FormData) {
  const { membership } = await requireStaff()
  const projectId = readProjectId(formData)
  if (!canSetClientVisibility(membership.role)) {
    back(projectId, 'error', 'Only owners and project managers can change this')
  }

  const taskId = String(formData.get('taskId') ?? '')
  if (!UUID.test(taskId)) back(projectId, 'error', 'That task was not found')
  const visible = formData.get('visible') === 'true'

  const supabase = await createServerSupabase()
  const { data: updated, error } = await supabase
    .from('tasks')
    .update({ client_visible: visible })
    .eq('id', taskId)
    .eq('project_id', projectId)
    .eq('org_id', membership.orgId)
    .select('id')

  if (error || !updated || updated.length === 0) back(projectId, 'error', DB_HELP)
  back(
    projectId,
    'saved',
    visible ? 'Task is now visible to the client' : 'Task is now internal'
  )
}

export async function setAssigneeVisibility(formData: FormData) {
  const { membership } = await requireStaff()
  const projectId = readProjectId(formData)
  if (!canSetClientVisibility(membership.role)) {
    back(projectId, 'error', 'Only owners and project managers can change this')
  }

  const show = formData.get('show') === 'true'

  const supabase = await createServerSupabase()
  const { data: updated, error } = await supabase
    .from('projects')
    .update({ show_assignee_to_client: show })
    .eq('id', projectId)
    .eq('org_id', membership.orgId)
    .select('id')

  if (error || !updated || updated.length === 0) back(projectId, 'error', DB_HELP)
  back(
    projectId,
    'saved',
    show ? 'Clients can now see who is assigned' : 'Assignee names are now hidden from clients'
  )
}
