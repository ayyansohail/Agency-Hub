'use server'

import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canLogTime } from '@/lib/permissions'
import { revalidatePath } from 'next/cache'

function validId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
}

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false

  const parsed = new Date(date + 'T00:00:00Z')

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  )
}

async function getContext() {
  const { user, membership } = await requireStaff()

  if (!canLogTime(membership.role)) {
    throw new Error('Permission denied')
  }

  const supabase = await createServerSupabase()

  return {
    user,
    membership,
    supabase,
  }
}

export async function saveTimeEntry(
  taskId: string,
  date: string,
  minutes: number,
  note: string,
  entryId?: string
): Promise<string | null> {
  if (!validId(taskId)) {
    return 'Invalid task'
  }

  if (!validDate(date)) {
    return 'Invalid date'
  }

  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440
  ) {
    return 'Duration must be between 1 and 1440 minutes'
  }

  if (note.length > 2000) {
    return 'Note is too long'
  }

  if (entryId && !validId(entryId)) {
    return 'Invalid entry ID'
  }

  const { user, membership, supabase } =
    await getContext()

  const { data: task, error: taskError } =
    await supabase
      .from('tasks')
      .select('id')
      .eq('id', taskId)
      .eq('org_id', membership.orgId)
      .eq('assignee_id', user.id)
      .eq('is_archived', false)
      .maybeSingle()

  if (taskError || !task) {
    return 'You can only log time against your assigned tasks'
  }

  const { error } = await supabase
    .from('time_entries')
    .insert({
      ...(entryId ? { id: entryId } : {}),
      org_id: membership.orgId,
      task_id: taskId,
      user_id: user.id,
      entry_date: date,
      minutes,
      note: note.trim() || null,
    })

  if (error) {
    if (entryId && error.code === '23505') {
      const { data: existing } = await supabase
        .from('time_entries')
        .select('id')
        .eq('id', entryId)
        .eq('org_id', membership.orgId)
        .eq('user_id', user.id)
        .eq('task_id', taskId)
        .maybeSingle()

      if (existing) {
        revalidatePath('/time')
        return null
      }
    }

    return 'Could not save time entry'
  }

  revalidatePath('/time')
  revalidatePath('/reports')

  return null
}

export async function editTimeEntry(
  entryId: string,
  date: string,
  minutes: number,
  note: string
): Promise<string | null> {
  if (!validId(entryId)) {
    return 'Invalid time entry'
  }

  if (!validDate(date)) {
    return 'Invalid date'
  }

  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440
  ) {
    return 'Invalid duration'
  }

  if (note.length > 2000) {
    return 'Note is too long'
  }

  const { user, membership, supabase } =
    await getContext()

  const { data, error } = await supabase
    .from('time_entries')
    .update({
      entry_date: date,
      minutes,
      note: note.trim() || null,
    })
    .eq('id', entryId)
    .eq('org_id', membership.orgId)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    return 'Could not update time entry'
  }

  revalidatePath('/time')
  revalidatePath('/reports')

  return null
}

export async function deleteTimeEntry(
  entryId: string
): Promise<string | null> {
  if (!validId(entryId)) {
    return 'Invalid time entry'
  }

  const { user, membership, supabase } =
    await getContext()

  const { data, error } = await supabase
    .from('time_entries')
    .delete()
    .eq('id', entryId)
    .eq('org_id', membership.orgId)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    return 'Could not delete time entry'
  }

  revalidatePath('/time')
  revalidatePath('/reports')

  return null
}