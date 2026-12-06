import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type ClientCompany = {
  id: string
  company_name: string
  contact_email: string | null
  contact_phone: string | null
}

type ClientFormProps = {
  client?: ClientCompany
  action: (formData: FormData) => Promise<void>
  error?: string
}

export default function ClientForm({
  client,
  action,
  error,
}: ClientFormProps) {
  const isEditing = Boolean(client)

  return (
    <form action={action} className="max-w-xl space-y-6">

      {client && (
        <input
          type="hidden"
          name="id"
          value={client.id}
        />
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="company_name">
          Company name *
        </Label>

        <Input
          id="company_name"
          name="company_name"
          placeholder="Enter company name"
          defaultValue={client?.company_name ?? ''}
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact_email">
          Contact email
        </Label>

        <Input
          id="contact_email"
          name="contact_email"
          type="email"
          placeholder="contact@example.com"
          defaultValue={client?.contact_email ?? ''}
        />

        <p className="text-xs text-muted-foreground">
          Optional company contact email.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact_phone">
          Contact phone
        </Label>

        <Input
          id="contact_phone"
          name="contact_phone"
          type="tel"
          placeholder="+92 300 1234567"
          defaultValue={client?.contact_phone ?? ''}
          maxLength={20}
        />

        <p className="text-xs text-muted-foreground">
          Optional. Enter a valid phone number between
          7 and 20 characters.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">
          {isEditing ? 'Save changes' : 'Create client'}
        </Button>

        <Button
          type="button"
          variant="outline"
          asChild
        >
          <Link
            href={client ? `/clients/${client.id}` : '/clients'}
          >
            Cancel
          </Link>
        </Button>
      </div>

    </form>
  )
}