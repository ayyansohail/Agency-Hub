'use server'

// No revalidatePath() before redirect(): in this Next.js version the pair
// can leave the browser stuck on the old page.

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canAssignTask, canCreateTask } from '@/lib/permissions'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

/**
 * Create, edit and archive tasks (US-07, FR-PRJ-04, FR-PRJ-06, FR-PRJ-15).
 *
 * Owners and managers can assign anyone on the team and set client
 * visibility. Employees can create tasks, always assigned to themselves
 * and always internal. A newly assigned person gets an email.
 */

const PRIORITIES = ['low', 'medium', 'high', 'urgent']
const DATE = /^\d{4}-\d{2}-\d{2}$/

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function fail(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(message)}`)
}

/** Reads and checks the form. Sends the user back with a message if anything is wrong. */
async function readTaskForm(
  formData: FormData,
  supabase: Supabase,
  orgId: string,
  userId: string,
  mayAssign: boolean,
  backTo: string
) {
  const title = String(formData.get('title') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const projectId = String(formData.get('project_id') ?? '')
  const dueDate = String(formData.get('due_date') ?? '').trim()
  const priority = String(formData.get('priority') ?? 'medium')
  const assigneeRaw = String(formData.get('assignee_id') ?? '')

  if (!title) fail(backTo, 'Give the task a title')
  if (title.length > 200) fail(backTo, 'Keep the title under 200 characters')
  if (description.length > 5000) fail(backTo, 'The description is too long')
  if (!PRIORITIES.includes(priority)) fail(backTo, 'Choose a priority')
  if (dueDate && (!DATE.test(dueDate) || Number.isNaN(Date.parse(dueDate)))) {
    fail(backTo, 'That due date is not valid')
  }

  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('org_id', orgId)
    .eq('is_archived', false)
    .maybeSingle()
  if (!project) fail(backTo, 'Choose one of your agency’s projects')

  // Employees can only create work for themselves.
  let assigneeId: string | null = mayAssign ? assigneeRaw || null : userId
  if (assigneeId && assigneeId !== userId) {
    const { data: member } = await supabase
      .from('memberships')
      .select('user_id')
      .eq('org_id', orgId)
      .eq('user_id', assigneeId)
      .eq('is_active', true)
      .in('role', ['owner', 'manager', 'employee'])
      .maybeSingle()
    if (!member) fail(backTo, 'Assign the task to someone on your team')
  }
  if (assigneeId === '') assigneeId = null

  return {
    title,
    description: description || null,
    project_id: projectId,
    assignee_id: assigneeId,
    due_date: dueDate || null,
    priority,
    // BR-07: only owners and managers expose anything to a client.
    client_visible: mayAssign && formData.get('client_visible') === 'on',
  }
}

/** Emails someone that a task was assigned to them. Never blocks saving. */
async function emailAssignee(
  supabase: Supabase,
  orgId: string,
  assigneeId: string,
  taskId: string,
  title: string,
  assignedBy: string
) {
  const { data: email } = await supabase.rpc('member_email', {
    p_org: orgId,
    p_user: assigneeId,
  })
  if (!email) return

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  await sendEmail({
    to: email as string,
    subject: `New task for you: ${title}`,
    html: emailLayout(`
      <p style="margin:0 0 12px;font-size:16px;font-weight:600;">${escapeHtml(title)}</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">
        ${escapeHtml(assignedBy)} assigned this task to you.
      </p>
      ${emailButton('Open your tasks', `${site}/tasks?task=${taskId}`)}
    `),
  })
}

export async function createTask(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canCreateTask(membership.role)) redirect('/tasks')

  const mayAssign = canAssignTask(membership.role)
  const supabase = await createServerSupabase()
  const values = await readTaskForm(
    formData,
    supabase,
    membership.orgId,
    user.id,
    mayAssign,
    '/tasks/new'
  )

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({ ...values, org_id: membership.orgId, created_by: user.id, status: 'todo' })
    .select('id')
    .single()

  if (error || !task) fail('/tasks/new', 'Could not create the task')

  if (values.assignee_id && values.assignee_id !== user.id) {
    await emailAssignee(
      supabase,
      membership.orgId,
      values.assignee_id,
      task.id,
      values.title,
      user.fullName ?? 'Your project manager'
    )
  }

  redirect(`/tasks?saved=${encodeURIComponent('Task created')}`)
}

export async function updateTask(formData: FormData) {
  const { user, membership } = await requireStaff()
  if (!canAssignTask(membership.role)) redirect('/tasks')

  const id = String(formData.get('id') ?? '')
  const backTo = `/tasks/${id}/edit`
  const supabase = await createServerSupabase()

  const { data: existing } = await supabase
    .from('tasks')
    .select('id, assignee_id')
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .maybeSingle()
  if (!existing) fail('/tasks', 'That task was not found')

  const values = await readTaskForm(formData, supabase, membership.orgId, user.id, true, backTo)

  const { error } = await supabase.from('tasks').update(values).eq('id', id)
  if (error) fail(backTo, 'Could not save the task')

  const newAssignee = values.assignee_id
  if (newAssignee && newAssignee !== existing.assignee_id && newAssignee !== user.id) {
    await emailAssignee(
      supabase,
      membership.orgId,
      newAssignee,
      id,
      values.title,
      user.fullName ?? 'Your project manager'
    )
  }

  redirect(`/tasks?saved=${encodeURIComponent('Task saved')}`)
}

/** Archives rather than deletes, so history stays (FR-PRJ-15). */
export async function archiveTask(formData: FormData) {
  const { membership } = await requireStaff()
  if (!canAssignTask(membership.role)) redirect('/tasks')

  const id = String(formData.get('id') ?? '')
  const supabase = await createServerSupabase()
  const { error } = await supabase
    .from('tasks')
    .update({ is_archived: true })
    .eq('id', id)
    .eq('org_id', membership.orgId)

  if (error) fail(`/tasks/${id}/edit`, 'Could not archive the task')
  redirect(`/tasks?saved=${encodeURIComponent('Task archived')}`)
}
