'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  saveTimeEntry,
  editTimeEntry,
  deleteTimeEntry,
} from './actions'

type Task = {
  id: string
  title: string
  project: string
}

type Entry = {
  id: string
  task_id: string
  task: string
  entry_date: string
  minutes: number
  note: string | null
}

type RunningTimer = {
  id: string
  taskId: string
  startedAt: number
  date: string
}

type Props = {
  userId: string
  orgId: string
  tasks: Task[]
  entries: Entry[]
}

function today() {
  const date = new Date()

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function formatTimer(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60

  return [h, m, s]
    .map(value => String(value).padStart(2, '0'))
    .join(':')
}

function formatMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

const selectClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

export default function TimeTracker({
  userId,
  orgId,
  tasks,
  entries,
}: Props) {
  const router = useRouter()

  const storageKey =
    `agencyhub-timer-${orgId}-${userId}`

  const [taskId, setTaskId] = useState('')
  const [running, setRunning] =
    useState<RunningTimer | null>(null)

  const [seconds, setSeconds] = useState(0)
  const [date, setDate] = useState('')
  const [hours, setHours] = useState('0')
  const [minutes, setMinutes] = useState('0')
  const [note, setNote] = useState('')
  const [editing, setEditing] =
    useState<string | null>(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [ready, setReady] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    setDate(today())

    function restoreTimer() {
      try {
        const stored = localStorage.getItem(storageKey)

        if (stored) {
          const timer = JSON.parse(stored) as RunningTimer

          if (
            timer.id &&
            timer.taskId &&
            Number.isFinite(timer.startedAt)
          ) {
            setRunning(timer)
            setTaskId(timer.taskId)

            setSeconds(
              Math.max(
                0,
                Math.floor(
                  (Date.now() - timer.startedAt) / 1000
                )
              )
            )

            return
          }
        }

        setRunning(null)
        setSeconds(0)
      } catch {
        setError('Could not restore the timer')
      }
    }

    restoreTimer()
    setReady(true)

    window.addEventListener('storage', restoreTimer)

    return () => {
      window.removeEventListener('storage', restoreTimer)
    }
  }, [storageKey])

  useEffect(() => {
    if (!running) return

    const interval = window.setInterval(() => {
      setSeconds(
        Math.max(
          0,
          Math.floor(
            (Date.now() - running.startedAt) / 1000
          )
        )
      )
    }, 1000)

    return () => window.clearInterval(interval)
  }, [running])

  function clearMessages() {
    setError('')
    setSuccess('')
  }

  function startTimer() {
    clearMessages()

    if (!taskId) {
      setError('Please select a task first')
      return
    }

    try {
      if (localStorage.getItem(storageKey)) {
        setError('A timer is already running')
        return
      }

      const timer: RunningTimer = {
        id: crypto.randomUUID(),
        taskId,
        startedAt: Date.now(),
        date: today(),
      }

      localStorage.setItem(
        storageKey,
        JSON.stringify(timer)
      )

      setRunning(timer)
      setSeconds(0)
    } catch {
      setError('Could not start timer')
    }
  }

  function stopTimer() {
    if (!running) return

    clearMessages()

    const elapsed = Math.max(
      1,
      Math.ceil(
        (Date.now() - running.startedAt) / 60000
      )
    )

    startTransition(async () => {
      try {
        const problem = await saveTimeEntry(
          running.taskId,
          running.date,
          elapsed,
          '',
          running.id
        )

        if (problem) {
          setError(problem)
          return
        }

        localStorage.removeItem(storageKey)

        setRunning(null)
        setSeconds(0)

        setSuccess(
          `Timer saved: ${formatMinutes(elapsed)}`
        )

        router.refresh()
      } catch {
        setError('Could not save timer')
      }
    })
  }

  function cancelTimer() {
    if (!window.confirm('Discard this running timer?')) {
      return
    }

    localStorage.removeItem(storageKey)
    setRunning(null)
    setSeconds(0)
    clearMessages()
  }

  function resetForm() {
    setEditing(null)
    setDate(today())
    setHours('0')
    setMinutes('0')
    setNote('')
  }

  function submitManualEntry() {
    clearMessages()

    if (
      !Number.isInteger(Number(hours)) ||
      !Number.isInteger(Number(minutes)) ||
      Number(hours) < 0 ||
      Number(minutes) < 0 ||
      Number(minutes) > 59
    ) {
      setError('Enter valid hours and minutes')
      return
    }

    const total =
      Number(hours) * 60 + Number(minutes)

    if (total <= 0 || total > 1440) {
      setError('Enter a valid duration')
      return
    }

    if (!editing && !taskId) {
      setError('Please select a task')
      return
    }

    startTransition(async () => {
      try {
        const problem = editing
          ? await editTimeEntry(
              editing,
              date,
              total,
              note
            )
          : await saveTimeEntry(
              taskId,
              date,
              total,
              note
            )

        if (problem) {
          setError(problem)
          return
        }

        setSuccess(
          editing
            ? 'Time entry updated'
            : 'Time entry added'
        )

        resetForm()
        router.refresh()
      } catch {
        setError('Could not save time entry')
      }
    })
  }

  function beginEdit(entry: Entry) {
    clearMessages()

    setEditing(entry.id)
    setDate(entry.entry_date)
    setHours(String(Math.floor(entry.minutes / 60)))
    setMinutes(String(entry.minutes % 60))
    setNote(entry.note ?? '')

    document
      .getElementById('manual-entry')
      ?.scrollIntoView({ behavior: 'smooth' })
  }

  function removeEntry(id: string) {
    if (!window.confirm('Delete this time entry?')) {
      return
    }

    clearMessages()

    startTransition(async () => {
      try {
        const problem = await deleteTimeEntry(id)

        if (problem) {
          setError(problem)
          return
        }

        if (editing === id) {
          resetForm()
        }

        setSuccess('Time entry deleted')
        router.refresh()
      } catch {
        setError('Could not delete entry')
      }
    })
  }

  const totalToday = entries
    .filter(entry => entry.entry_date === dateToday())
    .reduce((sum, entry) => sum + entry.minutes, 0)

  function dateToday() {
    return ready ? today() : ''
  }

  const totalMinutes = entries.reduce(
    (sum, entry) => sum + entry.minutes,
    0
  )

  return (
    <div className="space-y-6">

      {error && (
        <p role="alert" className="rounded-lg border border-destructive p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="rounded-lg border bg-muted p-3 text-sm">
          {success}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Logged today
          </p>
          <p className="mt-3 text-3xl font-semibold">
            {formatMinutes(totalToday)}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Total logged time
          </p>
          <p className="mt-3 text-3xl font-semibold">
            {formatMinutes(totalMinutes)}
          </p>
        </div>

      </div>

      <div className="grid gap-6 lg:grid-cols-2">

        <div className="space-y-5 rounded-xl border p-6">

          <h2 className="text-lg font-semibold">
            Task timer
          </h2>

          <label className="block space-y-2">
            <span className="text-sm font-medium">
              Select task
            </span>

            <select
              value={taskId}
              disabled={!ready || !!running || pending}
              onChange={event =>
                setTaskId(event.target.value)
              }
              className={selectClass}
            >
              <option value="">Select a task</option>

              {tasks.map(task => (
                <option key={task.id} value={task.id}>
                  {task.title} — {task.project}
                </option>
              ))}

              {running &&
                !tasks.some(task => task.id === running.taskId) && (
                  <option value={running.taskId}>
                    Previously selected task
                  </option>
                )}
            </select>

          </label>

          {tasks.length === 0 && (
            <p className="text-sm text-muted-foreground">
              You have no available assigned tasks.
            </p>
          )}

          <div className="rounded-lg bg-muted/40 p-8 text-center">
            <p className="font-mono text-5xl font-semibold tabular-nums">
              {formatTimer(seconds)}
            </p>

            <p className="mt-3 text-sm text-muted-foreground">
              {running ? 'Timer running' : 'Timer stopped'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">

            {running ? (
              <>
                <Button
                  disabled={pending}
                  onClick={stopTimer}
                  variant="destructive"
                >
                  Stop and save
                </Button>

                <Button
                  disabled={pending}
                  onClick={cancelTimer}
                  variant="outline"
                >
                  Discard timer
                </Button>
              </>
            ) : (
              <Button
                disabled={!ready || pending || !taskId}
                onClick={startTimer}
              >
                Start timer
              </Button>
            )}

          </div>

          <p className="text-xs text-muted-foreground">
            Your running timer is preserved in this browser
            when you refresh the page.
          </p>

        </div>

        <div
          id="manual-entry"
          className="space-y-4 rounded-xl border p-6"
        >

          <h2 className="text-lg font-semibold">
            {editing ? 'Edit time entry' : 'Add time manually'}
          </h2>

          <p className="text-sm text-muted-foreground">
            {editing
              ? `Editing: ${entries.find(e => e.id === editing)?.task ?? 'Time entry'}`
              : 'Choose a task using the selector beside the timer.'}
          </p>

          <label className="block space-y-2">
            <span className="text-sm font-medium">
              Date
            </span>

            <Input
              type="date"
              value={date}
              onChange={event =>
                setDate(event.target.value)
              }
            />
          </label>

          <div className="grid grid-cols-2 gap-3">

            <label className="space-y-2">
              <span className="text-sm font-medium">
                Hours
              </span>

              <Input
                type="number"
                min="0"
                max="24"
                value={hours}
                onChange={event =>
                  setHours(event.target.value)
                }
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium">
                Minutes
              </span>

              <Input
                type="number"
                min="0"
                max="59"
                value={minutes}
                onChange={event =>
                  setMinutes(event.target.value)
                }
              />
            </label>

          </div>

          <label className="block space-y-2">
            <span className="text-sm font-medium">
              Note (optional)
            </span>

            <textarea
              value={note}
              maxLength={2000}
              onChange={event =>
                setNote(event.target.value)
              }
              rows={3}
              className="w-full rounded-md border border-input bg-background p-3 text-sm"
              placeholder="Describe the work completed"
            />
          </label>

          <div className="flex gap-2">
            <Button
              disabled={!ready || pending}
              onClick={submitManualEntry}
            >
              {editing ? 'Save changes' : 'Add entry'}
            </Button>

            {editing && (
              <Button
                variant="outline"
                disabled={pending}
                onClick={resetForm}
              >
                Cancel
              </Button>
            )}
          </div>

        </div>

      </div>

      <section className="space-y-4">

        <div>
          <h2 className="text-lg font-semibold">
            My time entries
          </h2>

          <p className="text-sm text-muted-foreground">
            View and manage your recorded working hours.
          </p>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
            No time entries recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">

            <table className="w-full text-sm">

              <thead className="border-b">
                <tr className="text-left">
                  <th className="p-3 font-medium">Task</th>
                  <th className="p-3 font-medium">Date</th>
                  <th className="p-3 font-medium">Duration</th>
                  <th className="p-3 font-medium">Note</th>
                  <th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody>

                {entries.map(entry => (
                  <tr key={entry.id} className="border-b last:border-0">

                    <td className="p-3 font-medium">
                      {entry.task}
                    </td>

                    <td className="whitespace-nowrap p-3">
                      {entry.entry_date}
                    </td>

                    <td className="whitespace-nowrap p-3">
                      {formatMinutes(entry.minutes)}
                    </td>

                    <td className="max-w-xs whitespace-normal p-3 text-muted-foreground">
                      {entry.note || '—'}
                    </td>

                    <td className="p-3">
                      <div className="flex gap-2">

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => beginEdit(entry)}
                        >
                          Edit
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive"
                          disabled={pending}
                          onClick={() => removeEntry(entry.id)}
                        >
                          Delete
                        </Button>

                      </div>
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

      </section>

    </div>
  )
}