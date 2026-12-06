'use server'

import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { moveProblem, TASK_STATUSES, type TaskStatus } from '@/lib/task-status'

/**
 * Moves a task to a new status (US-08 board, US-10 rules, FR-PRJ-07/08/12).
 *
 * Called from the board when a card is dropped. Returns an error message,
 * or null. The database's tasks_update policy applies the "assignee or
 * manager" rule a second time.
 */
export async function moveTask(taskId: string, to: TaskStatus): Promise<string | null> {
  const { user, membership } = await requireStaff()

  if (!TASK_STATUSES.includes(to)) return 'Unknown status'

  const supabase = await createServerSupabase()

  const { data: task } = await supabase
    .from('tasks')
    .select('id, status, assignee_id')
    .eq('id', taskId)
    .eq('org_id', membership.orgId)
    .single()

  if (!task) return 'That task was not found'

  const problem = moveProblem(task.status as TaskStatus, to, {
    isManager: isAdmin(membership.role),
    isAssignee: task.assignee_id === user.id,
  })
  if (problem) return problem

  const { error } = await supabase
    .from('tasks')
    .update({ status: to })
    .eq('id', taskId)
    .eq('status', task.status) // nobody moved it in the meantime

  if (error) return 'Could not move the task'
  return null
}
