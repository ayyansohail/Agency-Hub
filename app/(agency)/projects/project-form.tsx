import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Company = {
  id: string
  company_name: string
}

type Project = {
  id: string
  client_id: string
  name: string
  description: string | null
  status: string
  start_date: string | null
  due_date: string | null
  included_revision_rounds: number
  meeting_link: string | null
}

type Props = {
  project?: Project
  companies: Company[]
  action: (formData: FormData) => Promise<void>
  error?: string
}

const fieldClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm'

export default function ProjectForm({
  project,
  companies,
  action,
  error,
}: Props) {
  const editing = Boolean(project)

  return (
    <form action={action} className="max-w-2xl space-y-6">
      {project && (
        <input type="hidden" name="id" value={project.id} />
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="name">Project name *</Label>
        <Input
          id="name"
          name="name"
          defaultValue={project?.name ?? ''}
          placeholder="Enter project name"
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="client_id">Client company *</Label>

        {editing ? (
          <p className="rounded-md border p-3 text-sm">
            {companies.find(c => c.id === project?.client_id)
              ?.company_name ?? 'Client company'}
          </p>
        ) : (
          <select
            id="client_id"
            name="client_id"
            className={fieldClass}
            defaultValue=""
            required
          >
            <option value="" disabled>Select client company</option>

            {companies.map(company => (
              <option key={company.id} value={company.id}>
                {company.company_name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={project?.description ?? ''}
          placeholder="Describe the project"
          className={fieldClass}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="status">Project status</Label>

        <select
          id="status"
          name="status"
          className={fieldClass}
          defaultValue={project?.status ?? 'planning'}
        >
          <option value="planning">Planning</option>
          <option value="in_progress">In progress</option>
          <option value="in_review">In review</option>
          <option value="blocked">On hold</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start_date">Start date</Label>
          <Input
            id="start_date"
            name="start_date"
            type="date"
            defaultValue={project?.start_date ?? ''}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date">Deadline</Label>
          <Input
            id="due_date"
            name="due_date"
            type="date"
            defaultValue={project?.due_date ?? ''}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="included_revision_rounds">
          Included revision rounds
        </Label>

        <Input
          id="included_revision_rounds"
          name="included_revision_rounds"
          type="number"
          min={0}
          max={100}
          step={1}
          defaultValue={project?.included_revision_rounds ?? 3}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="meeting_link">External meeting link</Label>

        <Input
          id="meeting_link"
          name="meeting_link"
          type="url"
          placeholder="https://meet.google.com/..."
          defaultValue={project?.meeting_link ?? ''}
        />

        <p className="text-xs text-muted-foreground">
          Optional. Only enter a meeting link intended for this project.
        </p>
      </div>

      <div className="flex gap-3">
        <Button
          type="submit"
          disabled={!editing && companies.length === 0}
        >
          {editing ? 'Save changes' : 'Create project'}
        </Button>

        <Button asChild variant="outline">
          <Link href={project ? `/projects/${project.id}` : '/projects'}>
            Cancel
          </Link>
        </Button>
      </div>
    </form>
  )
}