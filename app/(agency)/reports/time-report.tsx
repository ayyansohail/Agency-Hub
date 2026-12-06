'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Entry = {
  id: string
  taskId: string
  taskName: string
  projectId: string
  projectName: string
  userId: string
  employeeName: string
  date: string
  minutes: number
  note: string | null
}

type Option = {
  id: string
  name: string
}

type Task = Option & {
  projectId: string
}

type Props = {
  entries: Entry[]
  projects: Option[]
  tasks: Task[]
  employees: Option[]
}

type GroupBy = 'employee' | 'project' | 'task'

type Filters = {
  from: string
  to: string
  employee: string
  project: string
  task: string
  groupBy: GroupBy
}

const initialFilters: Filters = {
  from: '',
  to: '',
  employee: '',
  project: '',
  task: '',
  groupBy: 'employee',
}

const selectClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function formatMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function csvCell(value: string | number) {
  let text = String(value)

  // Prevent spreadsheet formula injection.
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = "'" + text
  }

  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(
  filename: string,
  rows: (string | number)[][]
) {
  const csv = rows
    .map(row => row.map(csvCell).join(','))
    .join('\r\n')

  const blob = new Blob(
    ['\uFEFF', csv],
    { type: 'text/csv;charset=utf-8;' }
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename

  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}

export default function TimeReport({
  entries,
  projects,
  tasks,
  employees,
}: Props) {
  const [filters, setFilters] =
    useState<Filters>(initialFilters)

  const [applied, setApplied] =
    useState<Filters>(initialFilters)

  const [error, setError] = useState('')

  function updateFilter<K extends keyof Filters>(
    key: K,
    value: Filters[K]
  ) {
    setFilters(previous => ({
      ...previous,
      [key]: value,
      ...(key === 'project' ? { task: '' } : {}),
    }))
  }

  function applyFilters() {
    if (
      filters.from &&
      filters.to &&
      filters.from > filters.to
    ) {
      setError(
        'From date must be before or equal to To date.'
      )
      return
    }

    setError('')
    setApplied({ ...filters })
  }

  function clearFilters() {
    setFilters({ ...initialFilters })
    setApplied({ ...initialFilters })
    setError('')
  }

  const availableTasks = tasks.filter(task =>
    !filters.project ||
    task.projectId === filters.project
  )

  const filteredEntries = useMemo(() => {
    return entries
      .filter(entry => {
        if (
          applied.from &&
          entry.date < applied.from
        ) {
          return false
        }

        if (
          applied.to &&
          entry.date > applied.to
        ) {
          return false
        }

        if (
          applied.employee &&
          entry.userId !== applied.employee
        ) {
          return false
        }

        if (
          applied.project &&
          entry.projectId !== applied.project
        ) {
          return false
        }

        if (
          applied.task &&
          entry.taskId !== applied.task
        ) {
          return false
        }

        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [entries, applied])

  const totalMinutes = filteredEntries.reduce(
    (sum, entry) => sum + entry.minutes,
    0
  )

  const employeeCount = new Set(
    filteredEntries.map(entry => entry.userId)
  ).size

  const projectCount = new Set(
    filteredEntries.map(entry => entry.projectId)
  ).size

  const groupedEntries = useMemo(() => {
    const groups = new Map<
      string,
      {
        id: string
        name: string
        entries: number
        minutes: number
      }
    >()

    filteredEntries.forEach(entry => {
      let id: string
      let name: string

      if (applied.groupBy === 'project') {
        id = entry.projectId
        name = entry.projectName
      } else if (applied.groupBy === 'task') {
        id = entry.taskId
        name = `${entry.taskName} — ${entry.projectName}`
      } else {
        id = entry.userId
        name = entry.employeeName
      }

      const group = groups.get(id) ?? {
        id,
        name,
        entries: 0,
        minutes: 0,
      }

      group.entries += 1
      group.minutes += entry.minutes

      groups.set(id, group)
    })

    return Array.from(groups.values()).sort(
      (a, b) => b.minutes - a.minutes
    )
  }, [filteredEntries, applied.groupBy])

  const groupLabel =
    applied.groupBy === 'employee'
      ? 'Employee'
      : applied.groupBy === 'project'
        ? 'Project'
        : 'Task'

  function exportEntries() {
    downloadCsv('agencyhub-time-report.csv', [
      [
        'Date',
        'Employee',
        'Project',
        'Task',
        'Minutes',
        'Hours',
        'Note',
      ],
      ...filteredEntries.map(entry => [
        entry.date,
        entry.employeeName,
        entry.projectName,
        entry.taskName,
        entry.minutes,
        (entry.minutes / 60).toFixed(2),
        entry.note ?? '',
      ]),
    ])
  }

  function exportSummary() {
    downloadCsv('agencyhub-time-summary.csv', [
      [
        groupLabel,
        'Entries',
        'Minutes',
        'Hours',
      ],
      ...groupedEntries.map(group => [
        group.name,
        group.entries,
        group.minutes,
        (group.minutes / 60).toFixed(2),
      ]),
      [
        'Total',
        filteredEntries.length,
        totalMinutes,
        (totalMinutes / 60).toFixed(2),
      ],
    ])
  }

  return (
    <div className="space-y-6">

      {/* Summary cards */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Total logged time
          </p>

          <p className="mt-3 text-3xl font-semibold">
            {formatMinutes(totalMinutes)}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Employees
          </p>

          <p className="mt-3 text-3xl font-semibold">
            {employeeCount}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Projects
          </p>

          <p className="mt-3 text-3xl font-semibold">
            {projectCount}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">
            Time entries
          </p>

          <p className="mt-3 text-3xl font-semibold">
            {filteredEntries.length}
          </p>
        </div>

      </div>

      {/* Filters */}

      <section className="space-y-4 rounded-xl border p-5">

        <h2 className="text-lg font-semibold">
          Filters
        </h2>

        {error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              From date
            </span>

            <Input
              type="date"
              value={filters.from}
              onChange={event =>
                updateFilter('from', event.target.value)
              }
            />

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              To date
            </span>

            <Input
              type="date"
              value={filters.to}
              onChange={event =>
                updateFilter('to', event.target.value)
              }
            />

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Employee
            </span>

            <select
              className={selectClass}
              value={filters.employee}
              onChange={event =>
                updateFilter('employee', event.target.value)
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
              Project
            </span>

            <select
              className={selectClass}
              value={filters.project}
              onChange={event =>
                updateFilter('project', event.target.value)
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
              Task
            </span>

            <select
              className={selectClass}
              value={filters.task}
              onChange={event =>
                updateFilter('task', event.target.value)
              }
            >
              <option value="">
                All tasks
              </option>

              {availableTasks.map(task => (
                <option
                  key={task.id}
                  value={task.id}
                >
                  {task.name}
                </option>
              ))}

            </select>

          </label>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Group by
            </span>

            <select
              className={selectClass}
              value={filters.groupBy}
              onChange={event =>
                updateFilter(
                  'groupBy',
                  event.target.value as GroupBy
                )
              }
            >
              <option value="employee">
                Employee
              </option>

              <option value="project">
                Project
              </option>

              <option value="task">
                Task
              </option>

            </select>

          </label>

        </div>

        <div className="flex flex-wrap gap-2">

          <Button onClick={applyFilters}>
            Apply filters
          </Button>

          <Button
            variant="outline"
            onClick={clearFilters}
          >
            Clear
          </Button>

        </div>

      </section>

      {/* Grouped report */}

      <section className="space-y-4">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-semibold">
              Time summary
            </h2>

            <p className="text-sm text-muted-foreground">
              Total time grouped by {applied.groupBy}.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={exportSummary}
            disabled={groupedEntries.length === 0}
          >
            Export summary CSV
          </Button>

        </div>

        {groupedEntries.length === 0 ? (
          <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
            No time entries match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">

            <table className="w-full text-sm">

              <thead className="border-b">

                <tr className="text-left">

                  <th className="p-4 font-medium">
                    {groupLabel}
                  </th>

                  <th className="p-4 font-medium">
                    Entries
                  </th>

                  <th className="p-4 font-medium">
                    Logged time
                  </th>

                  <th className="p-4 font-medium">
                    Share of total
                  </th>

                </tr>

              </thead>

              <tbody>

                {groupedEntries.map(group => {
                  const share = totalMinutes
                    ? (group.minutes / totalMinutes) * 100
                    : 0

                  return (
                    <tr
                      key={group.id}
                      className="border-b last:border-0"
                    >

                      <td className="p-4 font-medium">
                        {group.name}
                      </td>

                      <td className="p-4">
                        {group.entries}
                      </td>

                      <td className="whitespace-nowrap p-4">
                        {formatMinutes(group.minutes)}
                      </td>

                      <td className="min-w-40 p-4">

                        <div className="flex items-center gap-3">

                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">

                            <div
                              className="h-full rounded-full bg-primary"
                              style={{
                                width: `${share}%`,
                              }}
                            />

                          </div>

                          <span className="text-xs text-muted-foreground">
                            {share.toFixed(1)}%
                          </span>

                        </div>

                      </td>

                    </tr>
                  )
                })}

              </tbody>

              <tfoot className="border-t bg-muted/40">

                <tr>

                  <td className="p-4 font-semibold">
                    Total
                  </td>

                  <td className="p-4 font-semibold">
                    {filteredEntries.length}
                  </td>

                  <td className="p-4 font-semibold">
                    {formatMinutes(totalMinutes)}
                  </td>

                  <td className="p-4 font-semibold">
                    100%
                  </td>

                </tr>

              </tfoot>

            </table>

          </div>
        )}

      </section>

      {/* Individual records */}

      <section className="space-y-4">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-semibold">
              Detailed time entries
            </h2>

            <p className="text-sm text-muted-foreground">
              Individual records matching your filters.
            </p>
          </div>

          <Button
            variant="outline"
            disabled={filteredEntries.length === 0}
            onClick={exportEntries}
          >
            Export CSV
          </Button>

        </div>

        {filteredEntries.length === 0 ? (
          <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
            No time entries to display.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">

            <table className="w-full text-sm">

              <thead className="border-b">

                <tr className="text-left">

                  {[
                    'Date',
                    'Employee',
                    'Project',
                    'Task',
                    'Duration',
                    'Note',
                  ].map(label => (
                    <th
                      key={label}
                      className="p-3 font-medium"
                    >
                      {label}
                    </th>
                  ))}

                </tr>

              </thead>

              <tbody>

                {filteredEntries.map(entry => (
                  <tr
                    key={entry.id}
                    className="border-b last:border-0"
                  >

                    <td className="whitespace-nowrap p-3">
                      {entry.date}
                    </td>

                    <td className="p-3 font-medium">
                      {entry.employeeName}
                    </td>

                    <td className="p-3">
                      {entry.projectName}
                    </td>

                    <td className="p-3">
                      {entry.taskName}
                    </td>

                    <td className="whitespace-nowrap p-3">
                      {formatMinutes(entry.minutes)}
                    </td>

                    <td className="max-w-xs p-3 text-muted-foreground">
                      {entry.note || '—'}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Showing {filteredEntries.length} of {entries.length} accessible time entries.
        </p>

      </section>

    </div>
  )
}