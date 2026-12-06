'use server'

import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { canAssignToProject } from '@/lib/permissions'
import { createServerSupabase } from '@/lib/supabase'

function validId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
}

function fail(projectId: string, message: string): never {
  redirect(
    `/projects/${projectId}?error=${encodeURIComponent(message)}`
  )
}

async function getContext(formData: FormData) {
  const { membership } = await requireStaff()

  if (!canAssignToProject(membership.role)) {
    redirect('/projects')
  }

  const projectId = String(formData.get('project_id') ?? '')
  const userId = String(formData.get('user_id') ?? '')

  if (!validId(projectId) || !validId(userId)) {
    redirect('/projects?error=Invalid%20assignment')
  }

  const supabase = await createServerSupabase()

  const { data: project, error } = await supabase
    .from('projects')
    .select('id, client_id, is_archived')
    .eq('id', projectId)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (error || !project) {
    redirect('/projects?error=Project%20not%20found')
  }

  if (project.is_archived) {
    fail(projectId, 'Cannot modify an archived project')
  }

  return {
    supabase,
    membership,
    project,
    projectId,
    userId,
  }
}

// Assign a member to a project

export async function assignProjectMember(formData: FormData) {
  const {
    supabase,
    membership,
    project,
    projectId,
    userId,
  } = await getContext(formData)

  const { data: member, error: memberError } = await supabase
    .from('memberships')
    .select('user_id, role, client_id, is_active')
    .eq('org_id', membership.orgId)
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle()

  if (memberError || !member) {
    fail(projectId, 'Select an active agency member')
  }

  if (
    member.role === 'client' &&
    member.client_id !== project.client_id
  ) {
    fail(
      projectId,
      'This client belongs to a different company'
    )
  }

  if (
    !['owner', 'manager', 'employee', 'client'].includes(member.role)
  ) {
    fail(projectId, 'Invalid member role')
  }

  const { data: existing, error: existingError } = await supabase
    .from('project_members')
    .select('id')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle()

  if (existingError) {
    fail(projectId, 'Could not verify existing assignments')
  }

  if (existing) {
    fail(projectId, 'This member is already assigned')
  }

  const { error } = await supabase
    .from('project_members')
    .insert({
      project_id: projectId,
      user_id: userId,
    })

  if (error) {
    fail(
      projectId,
      error.code === '23505'
        ? 'This member is already assigned'
        : 'Could not assign project member'
    )
  }

  redirect(
    `/projects/${projectId}?saved=Member%20assigned`
  )
}

// Remove a member from a project

export async function removeProjectMember(formData: FormData) {
  const {
    supabase,
    projectId,
    userId,
  } = await getContext(formData)

  const { data, error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    fail(projectId, 'Could not remove project member')
  }

  redirect(
    `/projects/${projectId}?saved=Member%20removed`
  )
}
