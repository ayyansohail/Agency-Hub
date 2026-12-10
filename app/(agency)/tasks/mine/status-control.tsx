'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'

import {
  moveProblem,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from '@/lib/task-status'

import { moveTask } from '../board/actions'

type Props = {
  taskId: string
  status: TaskStatus
  isManager: boolean
}

export default function StatusControl({
  taskId,
  status,
  isManager,
}: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const allowedStatuses = TASK_STATUSES.filter(
    next =>
      next !== status &&
      !moveProblem(status, next, {
        isManager,
        isAssignee: true,
      })
  )

  function changeStatus(next: TaskStatus) {
    if (next === status) return

    setError(null)

    startTransition(async () => {
      try {
        const problem = await moveTask(taskId, next)

        if (problem) {
          setError(problem)
          return
        }

        router.refresh()
      } catch {
        setError('Could not update task status')
      }
    })
  }

  if (allowedStatuses.length === 0) {
    return (
      <div className="space-y-1">
        <Badge variant="secondary">
          {TASK_STATUS_LABELS[status]}
        </Badge>

        {status === 'in_review' && !isManager && (
          <p className="text-xs text-muted-foreground">
            Awaiting manager approval
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <select
        value={status}
        disabled={pending}
        onChange={event =>
          changeStatus(event.target.value as TaskStatus)
        }
        aria-label="Update task status"
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      >
        <option value={status}>
          {TASK_STATUS_LABELS[status]}
        </option>

        {allowedStatuses.map(next => (
          <option key={next} value={next}>
            {TASK_STATUS_LABELS[next]}
          </option>
        ))}
      </select>

      {pending && (
        <p className="text-xs text-muted-foreground">
          Updating...
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}