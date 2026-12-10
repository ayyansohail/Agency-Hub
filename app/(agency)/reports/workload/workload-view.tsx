'use client'

import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Option = {
  id: string
  name: string
}

type Task = {
  id: string
  title: string
  projectId: string
  projectName: string
  assigneeId: string
  status: string
  priority: string
  dueDate: string | null
  archived: boolean
}

type Entry = {
  id: string
  userId: string
  projectId: string
  date: string
  minutes: number
}

type ProjectMembership = {
  projectId: string
  userId: string
}

type Props = {
  orgId: string
  userId: string
  employees: Option[]
  projects: Option[]
  tasks: Task[]
  entries: Entry[]
  projectMemberships: ProjectMembership[]
}

type Filters = {
  week: string
  project: string
  employee: string
  capacity: string
}

const selectClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function dateString(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function monday(value: string) {
  const date = new Date(value + 'T12:00:00')
  const day = date.getDay()

  date.setDate(
    date.getDate() - ((day + 6) % 7)
  )

  return dateString(date)
}

function addDays(value: string, days: number) {
  const date = new Date(value + 'T12:00:00')

  date.setDate(date.getDate() + days)

  return dateString(date)
}

function formatMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function csvCell(value: string | number) {
  let text = String(value)

  if (
    /^[\s]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = "'" + text
  }

  return `"${text.replace(/"/g, '""')}"`
}

export default function WorkloadView({
  orgId,
  userId,
  employees,
  projects,
  tasks,
  entries,
  projectMemberships,
}: Props) {

  const storageKey =
    `agencyhub-workload-capacity-${orgId}-${userId}`

  const initialFilters: Filters = {
    week: '',
    project: '',
    employee: '',
    capacity: '40',
  }

  const [filters, setFilters] =
    useState<Filters>(initialFilters)

  const [applied, setApplied] =
    useState<Filters>(initialFilters)

  const [today, setToday] = useState('')
  const [error, setError] = useState('')

  const [expanded, setExpanded] =
    useState<string | null>(null)

  useEffect(() => {
    const currentDate = dateString(new Date())

    let capacity = '40'

    try {
      const saved = localStorage.getItem(storageKey)

      if (
        saved &&
        Number(saved) > 0 &&
        Number(saved) <= 168
      ) {
        capacity = saved
      }
    } catch {
      // Use the default capacity if storage fails.
    }

    const next: Filters = {
      week: monday(currentDate),
      project: '',
      employee: '',
      capacity,
    }

    setToday(currentDate)
    setFilters(next)
    setApplied(next)

  }, [storageKey])

  const weekEnd = applied.week
    ? addDays(applied.week, 6)
    : ''

  function applyFilters() {
    const capacity = Number(filters.capacity)

    if (
      !Number.isFinite(capacity) ||
      capacity <= 0 ||
      capacity > 168
    ) {
      setError(
        'Weekly capacity must be between 0 and 168 hours.'
      )
      return
    }

    if (!filters.week) {
      setError('Please select a week.')
      return
    }

    const next = {
      ...filters,
      week: monday(filters.week),
    }

    setError('')
    setFilters(next)
    setApplied(next)

    try {
      localStorage.setItem(
        storageKey,
        next.capacity
      )
    } catch {
      // Filters still work without local storage.
    }
  }

  function resetFilters() {
    const next: Filters = {
      week: monday(today),
      project: '',
      employee: '',
      capacity: '40',
    }

    setFilters(next)
    setApplied(next)
    setError('')

    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Ignore unavailable browser storage.
    }
  }

  function changeWeek(days: number) {
    if (!applied.week) return

    const next = {
      ...applied,
      week: addDays(applied.week, days),
    }

    setFilters(next)
    setApplied(next)
    setError('')
  }

  const rows = useMemo(() => {
    if (!applied.week || !today) return []

    const capacity = Number(applied.capacity)

    const scopedTasks = tasks.filter(task =>
      !applied.project ||
      task.projectId === applied.project
    )

    const scopedEntries = entries.filter(entry =>
      (
        !applied.project ||
        entry.projectId === applied.project
      ) &&
      entry.date >= applied.week &&
      entry.date <= weekEnd
    )

    const scopedEmployees = employees.filter(
      employee => {
        if (
          applied.employee &&
          employee.id !== applied.employee
        ) {
          return false
        }

        if (!applied.project) return true

        return (
          projectMemberships.some(member =>
            member.userId === employee.id &&
            member.projectId === applied.project
          ) ||
          scopedTasks.some(task =>
            task.assigneeId === employee.id
          ) ||
          scopedEntries.some(entry =>
            entry.userId === employee.id
          )
        )
      }
    )

    return scopedEmployees.map(employee => {

      const assigned = scopedTasks.filter(task =>
        task.assigneeId === employee.id &&
        !task.archived
      )

      const openTasks = assigned.filter(
        task => task.status !== 'done'
      )

      const dueThisWeek = openTasks.filter(task =>
        task.dueDate &&
        task.dueDate >= applied.week &&
        task.dueDate <= weekEnd
      )

      const overdue = openTasks.filter(task =>
        task.dueDate &&
        task.dueDate < today
      )

      const minutes = scopedEntries
        .filter(entry =>
          entry.userId === employee.id
        )
        .reduce(
          (sum, entry) =>
            sum + entry.minutes,
          0
        )

      const capacityMinutes = capacity * 60

      const utilization =
        minutes / capacityMinutes * 100

      const remaining =
        capacityMinutes - minutes

      return {
        id: employee.id,
        name: employee.name,
        open: openTasks.length,
        due: dueThisWeek.length,
        overdue: overdue.length,
        minutes,
        capacity,
        utilization,
        remaining,
        tasks: openTasks.sort((a, b) =>
          (a.dueDate ?? '9999-12-31')
            .localeCompare(
              b.dueDate ?? '9999-12-31'
            )
        ),
      }

    }).sort((a, b) =>
      b.utilization - a.utilization ||
      b.overdue - a.overdue ||
      b.open - a.open
    )

  }, [
    employees,
    tasks,
    entries,
    projectMemberships,
    applied,
    weekEnd,
    today,
  ])

  const totals = rows.reduce(
    (sum, row) => ({
      open: sum.open + row.open,
      due: sum.due + row.due,
      overdue: sum.overdue + row.overdue,
      minutes: sum.minutes + row.minutes,
    }),
    {
      open: 0,
      due: 0,
      overdue: 0,
      minutes: 0,
    }
  )

  function exportCsv() {
    const records = [
      [
        'Employee',
        'Week start',
        'Week end',
        'Open tasks',
        'Due this week',
        'Overdue',
        'Logged hours',
        'Weekly capacity',
        'Utilization percentage',
        'Remaining capacity hours',
      ],

      ...rows.map(row => [
        row.name,
        applied.week,
        weekEnd,
        row.open,
        row.due,
        row.overdue,
        (row.minutes / 60).toFixed(2),
        row.capacity,
        row.utilization.toFixed(1),
        (row.remaining / 60).toFixed(2),
      ]),
    ]

    const csv = records
      .map(row =>
        row.map(csvCell).join(',')
      )
      .join('\r\n')

    const blob = new Blob(
      ['\uFEFF', csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url

    link.download =
      `agencyhub-workload-${applied.week}.csv`

    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  if (!today) {
    return (
      <p className="text-sm text-muted-foreground">
        Loading workload...
      </p>
    )
  }

  return (
    <div className="space-y-6">

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {[
          ['Employees', rows.length],
          ['Open tasks', totals.open],
          ['Due this week', totals.due],
          ['Overdue tasks', totals.overdue],
        ].map(([label, value]) => (

          <div
            key={label}
            className="rounded-xl border p-5"
          >

            <p className="text-sm text-muted-foreground">
              {label}
            </p>

            <p className="mt-3 text-3xl font-semibold">
              {value}
            </p>

          </div>

        ))}

      </div>

      <section className="space-y-4 rounded-xl border p-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-semibold">
              Weekly workload
            </h2>

            <p className="text-sm text-muted-foreground">
              {applied.week} to {weekEnd}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">

            <Button
              variant="outline"
              onClick={() => changeWeek(-7)}
            >
              Previous week
            </Button>

            <Button
              variant="outline"
              onClick={() => changeWeek(7)}
            >
              Next week
            </Button>

          </div>

        </div>

        {error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Select week
            </span>

            <Input
              type="date"
              value={filters.week}
              onChange={event =>
                setFilters(previous => ({
                  ...previous,
                  week: event.target.value,
                }))
              }
            />

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Project
            </span>

            <select
              className={selectClass}
              value={filters.project}
              onChange={event =>
                setFilters(previous => ({
                  ...previous,
                  project: event.target.value,
                }))
              }
            >

              <option value="">
                All projects
              </option>

              {projects.map(project => (
                <option
                  key={project.id}
                  value={project.id}
                >
                  {project.name}
                </option>
              ))}

            </select>

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Employee
            </span>

            <select
              className={selectClass}
              value={filters.employee}
              onChange={event =>
                setFilters(previous => ({
                  ...previous,
                  employee: event.target.value,
                }))
              }
            >

              <option value="">
                All employees
              </option>

              {employees.map(employee => (
                <option
                  key={employee.id}
                  value={employee.id}
                >
                  {employee.name}
                </option>
              ))}

            </select>

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Weekly capacity (hours)
            </span>

            <Input
              type="number"
              min="1"
              max="168"
              step="1"
              value={filters.capacity}
              onChange={event =>
                setFilters(previous => ({
                  ...previous,
                  capacity: event.target.value,
                }))
              }
            />

          </label>

        </div>

        <div className="flex flex-wrap gap-2">

          <Button onClick={applyFilters}>
            Apply filters
          </Button>

          <Button
            variant="outline"
            onClick={resetFilters}
          >
            Clear
          </Button>

        </div>

      </section>

      <section className="space-y-4">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>

            <h2 className="text-lg font-semibold">
              Workload per employee
            </h2>

            <p className="text-sm text-muted-foreground">
              Total logged this week: {formatMinutes(totals.minutes)}
            </p>

          </div>

          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={rows.length === 0}
          >
            Export CSV
          </Button>

        </div>

        {rows.length === 0 ? (

          <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
            No employees match the selected filters.
          </div>

        ) : (

          <div className="overflow-x-auto rounded-lg border">

            <table className="w-full text-sm">

              <thead className="border-b">

                <tr className="text-left">

                  {[
                    'Employee',
                    'Open',
                    'Due this week',
                    'Overdue',
                    'Logged time',
                    'Capacity usage',
                    'Status',
                    'Details',
                  ].map(label => (

                    <th
                      key={label}
                      className="whitespace-nowrap p-3 font-medium"
                    >
                      {label}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {rows.map(row => {

                  const overloaded =
                    row.utilization > 100

                  const nearCapacity =
                    row.utilization >= 80 &&
                    !overloaded

                  const color = overloaded
                    ? 'bg-red-500'
                    : nearCapacity
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'

                  return (

                    <WorkloadRow
                      key={row.id}
                      row={row}
                      color={color}
                      overloaded={overloaded}
                      nearCapacity={nearCapacity}
                      expanded={expanded === row.id}
                      onToggle={() =>
                        setExpanded(
                          expanded === row.id
                            ? null
                            : row.id
                        )
                      }
                    />

                  )
                })}

              </tbody>

            </table>

          </div>

        )}

        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">

          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500" />
            Below 80%
          </span>

          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-amber-500" />
            80–100% capacity
          </span>

          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-red-500" />
            Above 100%
          </span>

        </div>

        <p className="text-xs text-muted-foreground">
          Capacity usage compares recorded hours for the selected
          week with the configured weekly capacity. Open and overdue
          tasks reflect their current status, not historical snapshots.
          Logged hours are not a forecast of remaining task effort.
        </p>

      </section>

    </div>
  )
}

type WorkloadRowProps = {
  row: {
    id: string
    name: string
    open: number
    due: number
    overdue: number
    minutes: number
    capacity: number
    utilization: number
    remaining: number
    tasks: Task[]
  }
  color: string
  overloaded: boolean
  nearCapacity: boolean
  expanded: boolean
  onToggle: () => void
}

function WorkloadRow({
  row,
  color,
  overloaded,
  nearCapacity,
  expanded,
  onToggle,
}: WorkloadRowProps) {

  return (
    <>

      <tr className="border-b">

        <td className="p-3 font-medium">
          {row.name}
        </td>

        <td className="p-3">
          {row.open}
        </td>

        <td className="p-3">
          {row.due}
        </td>

        <td className="p-3">

          <span className={
            row.overdue > 0
              ? 'font-medium text-red-600'
              : ''
          }>
            {row.overdue}
          </span>

        </td>

        <td className="whitespace-nowrap p-3">

          {formatMinutes(row.minutes)}

          <p className="text-xs text-muted-foreground">
            of {row.capacity}h
          </p>

        </td>

        <td className="min-w-36 p-3">

          <div className="space-y-2">

            <div className="h-2 overflow-hidden rounded-full bg-muted">

              <div
                className={`h-full rounded-full ${color}`}
                style={{
                  width: `${Math.min(
                    100,
                    row.utilization
                  )}%`,
                }}
              />

            </div>

            <span className="text-xs text-muted-foreground">
              {row.utilization.toFixed(1)}%
            </span>

          </div>

        </td>

        <td className="whitespace-nowrap p-3">

          <span className={
            `rounded-full px-2 py-1 text-xs font-medium ${
              overloaded
                ? 'bg-red-100 text-red-700'
                : nearCapacity
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
            }`
          }>

            {overloaded
              ? 'Over capacity'
              : nearCapacity
                ? 'Near capacity'
                : 'Below capacity'}

          </span>

        </td>

        <td className="p-3">

          <Button
            size="sm"
            variant="outline"
            onClick={onToggle}
          >
            {expanded ? 'Hide' : 'View'}
          </Button>

        </td>

      </tr>

      {expanded && (

        <tr className="border-b bg-muted/30">

          <td colSpan={8} className="p-5">

            <div className="space-y-3">

              <h3 className="font-semibold">
                {row.name} — Assigned open tasks
              </h3>

              <p className="text-sm text-muted-foreground">

                {row.remaining >= 0
                  ? `${(
                      row.remaining / 60
                    ).toFixed(1)} hours below weekly capacity`
                  : `${(
                      -row.remaining / 60
                    ).toFixed(1)} hours over weekly capacity`}

              </p>

              {row.tasks.length === 0 ? (

                <p className="text-sm text-muted-foreground">
                  No open tasks assigned.
                </p>

              ) : (

                <div className="divide-y rounded-lg border bg-background">

                  {row.tasks.map(task => (

                    <div
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3"
                    >

                      <div>

                        <Link
                          href={`/tasks/${task.id}`}
                          className="font-medium hover:underline"
                        >
                          {task.title}
                        </Link>

                        <p className="text-xs text-muted-foreground">
                          {task.projectName}
                        </p>

                      </div>

                      <div className="flex flex-wrap gap-3 text-xs">

                        <span>
                          {task.dueDate ?? 'No deadline'}
                        </span>

                        <span className="capitalize">
                          {task.priority}
                        </span>

                        <span>
                          {task.status.replace(/_/g, ' ')}
                        </span>

                      </div>

                    </div>

                  ))}

                </div>

              )}

            </div>

          </td>

        </tr>

      )}

    </>
  )
}