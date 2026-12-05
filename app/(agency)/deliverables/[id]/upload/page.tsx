import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canUploadDeliverable } from '@/lib/permissions'
import { UploadForm } from '@/components/upload-form'

/** Upload a new version — agency side (US-12, wireframe page 22). */
export default async function UploadVersionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { membership } = await requireStaff()
  if (!canUploadDeliverable(membership.role)) redirect('/deliverables')

  const { id } = await params
  const supabase = await createServerSupabase()

  const { data: deliverable } = await supabase
    .from('deliverables')
    .select('id, title, org_id, projects(name), deliverable_versions(version_no)')
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .single()

  if (!deliverable) notFound()

  const nextVersion =
    Math.max(0, ...(deliverable.deliverable_versions ?? []).map((v: any) => v.version_no)) + 1

  const projectName = (deliverable.projects as any)?.name

  return (
    <div className="space-y-8">
      <div>
        <Link href="/deliverables" className="text-sm text-muted-foreground hover:text-foreground">
          ← Deliverables
        </Link>
        <h1 className="pt-2 text-2xl font-semibold tracking-tight">{deliverable.title}</h1>
        <p className="text-sm text-muted-foreground">
          {projectName ? `${projectName} · ` : ''}Uploading version {nextVersion}
        </p>
      </div>

      <UploadForm
        deliverableId={deliverable.id}
        orgId={membership.orgId}
        nextVersion={nextVersion}
      />
    </div>
  )
}
