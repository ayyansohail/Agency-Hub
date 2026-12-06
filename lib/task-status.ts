/**
 * Task statuses and the moves allowed between them (US-10, FR-PRJ-07,
 * SRS section 7.3).
 *
 *   To Do        → In Progress, Blocked                 assignee or manager
 *   In Progress  → In Review, Blocked, To Do            assignee or manager
 *   In Review    → Done, In Progress                    manager only
 *   Blocked      → To Do, In Progress                   assignee or manager
 *   Done         → (none)
 *
 * "Manager" here means owner or project manager. In Review → Done is the
 * manager's internal sign-off before anything reaches a client, which is
 * why an assignee can't approve their own work.
 *
 * Safe to import anywhere: no server code. The board uses it to grey out
 * moves that aren't allowed; the server action uses it to refuse them.
 */

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'blocked' | 'done'

/** Board column order. */
export const TASK_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'blocked', 'done']

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  blocked: 'Blocked',
  done: 'Done',
}

const TRANSITIONS: Record<TaskStatus, { to: TaskStatus[]; managerOnly: boolean }> = {
  todo: { to: ['in_progress', 'blocked'], managerOnly: false },
  in_progress: { to: ['in_review', 'blocked', 'todo'], managerOnly: false },
  in_review: { to: ['done', 'in_progress'], managerOnly: true },
  blocked: { to: ['todo', 'in_progress'], managerOnly: false },
  done: { to: [], managerOnly: true },
}

/**
 * Whether this person may move this task from one status to another.
 * Returns null if allowed, or the reason it isn't.
 */
export function moveProblem(
  from: TaskStatus,
  to: TaskStatus,
  who: { isManager: boolean; isAssignee: boolean }
): string | null {
  if (from === to) return null

  const rule = TRANSITIONS[from]
  if (!rule.to.includes(to)) {
    return from === 'done'
      ? 'A finished task can’t be moved'
      : `A task can’t go from ${TASK_STATUS_LABELS[from]} to ${TASK_STATUS_LABELS[to]}`
  }
  if (rule.managerOnly && !who.isManager) {
    return 'Only a project manager can move a task out of In Review'
  }
  if (!who.isManager && !who.isAssignee) {
    return 'You can only move tasks assigned to you'
  }
  return null
}
