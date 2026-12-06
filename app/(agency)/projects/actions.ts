'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'

const STATUSES = [
  'planning',
  'in_progress',
  'in_review',
  'blocked',
  'completed',
]

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`)
}

function validId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
}

async function requireProjectAdmin() {
  const { membership } = await requireStaff()

  if (
    membership.role !== 'owner' &&
    membership.role !== 'manager'
  ) {
    redirect('/projects')
  }

  return membership
}

function readProjectForm(formData: FormData, backTo: string) {
  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const status = String(formData.get('status') ?? 'planning')
  const startDate = String(formData.get('start_date') ?? '')
  const dueDate = String(formData.get('due_date') ?? '')
  const meetingLink = String(formData.get('meeting_link') ?? '').trim()
  const rounds = Number(formData.get('included_revision_rounds'))

  if (!name || name.length > 200) {
    fail(backTo, 'Enter a valid project name')
  }

  if (!STATUSES.includes(status)) {
    fail(backTo, 'Invalid project status')
  }

  if (
    (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) ||
    (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
  ) {
    fail(backTo, 'Invalid project date')
  }

  if (startDate && dueDate && dueDate < startDate) {
    fail(backTo, 'Deadline cannot be before the start date')
  }

  if (!Number.isInteger(rounds) || rounds < 0 || rounds > 100) {
    fail(backTo, 'Enter valid included revision rounds')
  }

  if (meetingLink) {
    let valid = false

    try {
      const url = new URL(meetingLink)
      valid = ['http:', 'https:'].includes(url.protocol)
    } catch {
      valid = false
    }

    if (!valid) {
      fail(backTo, 'Enter a valid HTTP or HTTPS meeting link')
    }
  }

  return {
    name,
    description: description || null,
    status,
    start_date: startDate || null,
    due_date: dueDate || null,
    included_revision_rounds: rounds,
    meeting_link: meetingLink || null,
  }
}

function refreshProjects() {
  revalidatePath('/projects')
  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/portal')
}

export async function createProject(formData: FormData) {
  const membership = await requireProjectAdmin()
  const supabase = await createServerSupabase()

  const clientId = String(formData.get('client_id') ?? '')

  if (!validId(clientId)) {
    fail('/projects/new', 'Select a client company')
  }

  const values = readProjectForm(formData, '/projects/new')

  const { data: client } = await supabase
    .from('client_companies')
    .select('id')
    .eq('id', clientId)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .maybeSingle()

  if (!client) {
    fail('/projects/new', 'Select an active client company')
  }

  const { data, error } = await supabase
    .from('projects')
    .insert({
      ...values,
      org_id: membership.orgId,
      client_id: clientId,
      is_archived: false,
      show_assignee_to_client: false,
    })
    .select('id')
    .single()

  if (error || !data) {
    fail('/projects/new', 'Could not create project')
  }

  refreshProjects()

  redirect(`/projects/${data.id}?saved=Project%20created`)
}

export async function updateProject(formData: FormData) {
  const membership = await requireProjectAdmin()
  const supabase = await createServerSupabase()

  const id = String(formData.get('id') ?? '')

  if (!validId(id)) {
    fail('/projects', 'Invalid project')
  }

  const backTo = `/projects/${id}/edit`
  const values = readProjectForm(formData, backTo)

  const { data, error } = await supabase
    .from('projects')
    .update(values)
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    fail(backTo, 'Could not update project')
  }

  refreshProjects()

  redirect(`/projects/${id}?saved=Project%20updated`)
}

export async function archiveProject(formData: FormData) {
  const membership = await requireProjectAdmin()
  const supabase = await createServerSupabase()

  const id = String(formData.get('id') ?? '')

  if (!validId(id)) {
    fail('/projects', 'Invalid project')
  }

  if (formData.get('confirm_archive') !== 'yes') {
    fail(`/projects/${id}/edit`, 'Confirm the archive action')
  }

  const { data, error } = await supabase
    .from('projects')
    .update({
      is_archived: true,
      status: 'archived',
    })
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    fail(`/projects/${id}/edit`, 'Could not archive project')
  }

  refreshProjects()

  redirect('/projects?saved=Project%20archived')
}