'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { moveTask } from '@/app/(agency)/tasks/board/actions'
import {
  moveProblem,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from '@/lib/task-status'

/**
 * Drag-and-drop task board (US-08, FR-PRJ-08, wireframe page 16).
 *
 * One column per status. Dragging a card asks the server to move it; the
 * card moves at once and snaps back with a message if the move was
 * refused. Columns a card may not go to are dimmed while dragging, using
 * the same rules the server enforces (lib/task-status.ts).
 *
 * Each card also has a small status menu, so the board works with a
 * keyboard and on phones, where dragging is awkward.
 */

export type BoardTask = {
  id: string
  title: string
  status: TaskStatus
  priority: string
  due_date: string | null
  assignee_id: string | null
  assignee_name: string | null
  project_name: string | null
}

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-muted-foreground/40',
  medium: 'bg-sky-500',
  high: 'bg-amber-500',
  urgent: 'bg-red-500',
}

function shortDate(value: string | null) {
  if (!value) return null
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(value)
  )
}

export function TaskBoard({
  initialTasks,
  userId,
  isManager,
}: {
  initialTasks: BoardTask[]
  userId: string
  isManager: boolean
}) {
  const router = useRouter()
  const [tasks, setTasks] = useState(initialTasks)
  const [dragging, setDragging] = useState<BoardTask | null>(null)
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const today = new Date().toISOString().slice(0, 10)

  function problemFor(task: BoardTask, to: TaskStatus) {
    return moveProblem(task.status, to, {
      isManager,
      isAssignee: task.assignee_id === userId,
    })
  }

  function move(task: BoardTask, to: TaskStatus) {
    if (task.status === to) return
    const problem = problemFor(task, to)
    if (problem) {
      setMessage(problem)
      return
    }

    const from = task.status
    setMessage(null)
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, status: to } : t)))

    startTransition(async () => {
      const error = await moveTask(task.id, to)
      if (error) {
        setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, status: from } : t)))
        setMessage(error)
      } else {
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-3">
      {message && (
        <p
          role="status"
          className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive"
        >
          {message}
        </p>
      )}

      <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks.filter((t) => t.status === status)
          const allowed = dragging ? !problemFor(dragging, status) : true

          return (
            <section
              key={status}
              aria-label={TASK_STATUS_LABELS[status]}
              onDragOver={(e) => {
                if (dragging && allowed) {
                  e.preventDefault()
                  setOverColumn(status)
                }
              }}
              onDragLeave={() => setOverColumn((c) => (c === status ? null : c))}
              onDrop={(e) => {
                e.preventDefault()
                if (dragging) move(dragging, status)
                setDragging(null)
                setOverColumn(null)
              }}
              className={cn(
                'flex min-h-48 min-w-56 flex-col gap-2 rounded-lg border border-border bg-muted/30 p-2 transition-colors',
                dragging && !allowed && 'opacity-40',
                overColumn === status && 'border-foreground/60 bg-muted'
              )}
            >
              <div className="flex items-center justify-between px-1 py-1">
                <h2 className="text-sm font-medium">{TASK_STATUS_LABELS[status]}</h2>
                <span className="text-xs text-muted-foreground">{columnTasks.length}</span>
              </div>

              {columnTasks.map((task) => {
                const due = shortDate(task.due_date)
                const overdue = task.due_date && task.due_date < today && task.status !== 'done'

                return (
                  <article
                    key={task.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      setDragging(task)
                      setMessage(null)
                    }}
                    onDragEnd={() => {
                      setDragging(null)
                      setOverColumn(null)
                    }}
                    className="cursor-grab space-y-2 rounded-md border border-border bg-background p-3 shadow-xs active:cursor-grabbing"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={cn('mt-1.5 size-2 shrink-0 rounded-full', PRIORITY_DOT[task.priority])}
                        title={`${task.priority} priority`}
                      />
                      <p className="text-sm font-medium leading-snug">{task.title}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {task.project_name ?? '—'}
                      {task.assignee_name ? ` · ${task.assignee_name}` : ' · Unassigned'}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn('text-xs', overdue ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                        {due ? (overdue ? `Overdue · ${due}` : `Due ${due}`) : 'No due date'}
                      </span>
                      <select
                        aria-label={`Move ${task.title}`}
                        value={task.status}
                        onChange={(e) => move(task, e.target.value as TaskStatus)}
                        className="rounded border border-input bg-transparent px-1 py-0.5 text-xs"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s} disabled={s !== task.status && !!problemFor(task, s)}>
                            {TASK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                )
              })}

              {columnTasks.length === 0 && (
                <p className="px-1 py-4 text-center text-xs text-muted-foreground">No tasks</p>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
