import { requireStaff } from '@/lib/auth'
import { canAssignToProject } from '@/lib/permissions'
import { createServerSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  assignProjectMember,
  removeProjectMember,
} from './member-actions'

type Props = {
  projectId: string
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Agency Owner',
  manager: 'Project Manager',
  employee: 'Employee',
  client: 'Client',
}

export default async function ProjectMembers({
  projectId,
}: Props) {
  const { membership } = await requireStaff()
  const supabase = await createServerSupabase()

  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, client_id, is_archived')
    .eq('id', projectId)
    .eq('org_id', membership.orgId)
    .maybeSingle()

  if (projectError || !project) {
    return (
      <p className="text-sm text-destructive">
        Could not load project members.
      </p>
    )
  }

  const mayManage =
    canAssignToProject(membership.role) &&
    !project.is_archived

  const { data: assignments, error: assignmentError } =
    await supabase
      .from('project_members')
      .select('id, user_id')
      .eq('project_id', projectId)
      .order('created_at')

  const { data: memberships, error: membershipError } =
    await supabase
      .from('memberships')
      .select('user_id, role, client_id, is_active')
      .eq('org_id', membership.orgId)

  if (assignmentError || membershipError) {
    return (
      <p className="text-sm text-destructive">
        Could not load project members.
      </p>
    )
  }

  const userIds = [
    ...new Set(
      (memberships ?? []).map(member => member.user_id)
    ),
  ]

  const { data: profiles, error: profileError } = userIds.length
    ? await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds)
    : { data: [], error: null }

  if (profileError) {
    return (
      <p className="text-sm text-destructive">
        Could not load member profiles.
      </p>
    )
  }

  const profileNames = new Map(
    (profiles ?? []).map(profile => [
      profile.id,
      profile.full_name || 'Unnamed member',
    ])
  )

  const membershipMap = new Map(
    (memberships ?? []).map(member => [
      member.user_id,
      member,
    ])
  )

  const assignedIds = new Set(
    (assignments ?? []).map(member => member.user_id)
  )

  const eligibleMembers = (memberships ?? []).filter(member => {
    if (!member.is_active) return false
    if (assignedIds.has(member.user_id)) return false

    if (member.role === 'client') {
      return member.client_id === project.client_id
    }

    return ['owner', 'manager', 'employee'].includes(member.role)
  })

  const staffOptions = eligibleMembers.filter(
    member => member.role !== 'client'
  )

  const clientOptions = eligibleMembers.filter(
    member => member.role === 'client'
  )

  return (
    <section className="space-y-4">

      <div>
        <h2 className="text-lg font-semibold">
          Project members
        </h2>

        <p className="text-sm text-muted-foreground">
          Manage the people assigned to this project.
        </p>
      </div>

      {!assignments?.length ? (
        <div className="rounded-lg border p-6 text-sm text-muted-foreground">
          No members assigned to this project yet.
        </div>
      ) : (
        <div className="divide-y rounded-lg border">

          {assignments.map(assignment => {
            const member = membershipMap.get(
              assignment.user_id
            )

            const name = profileNames.get(
              assignment.user_id
            ) ?? 'Unavailable member'

            return (
              <div
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="flex items-center gap-3">

                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-sm font-medium">
                    {name
                      .split(' ')
                      .slice(0, 2)
                      .map((word: string) => word[0])
                      .join('')
                      .toUpperCase()}
                  </div>

                  <div className="space-y-1">

                    <p className="font-medium">
                      {name}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">
                        {member
                          ? ROLE_LABELS[member.role]
                          : 'Unavailable'}
                      </Badge>

                      {member && !member.is_active && (
                        <Badge variant="outline">
                          Inactive
                        </Badge>
                      )}
                    </div>

                  </div>

                </div>

                {mayManage && (
                  <form action={removeProjectMember}>
                    <input
                      type="hidden"
                      name="project_id"
                      value={projectId}
                    />

                    <input
                      type="hidden"
                      name="user_id"
                      value={assignment.user_id}
                    />

                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                    >
                      Remove
                    </Button>
                  </form>
                )}

              </div>
            )
          })}

        </div>
      )}

      {mayManage && (
        <div className="space-y-3 rounded-lg border p-5">

          <h3 className="font-medium">
            Assign member
          </h3>

          {eligibleMembers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No additional eligible members are available.
            </p>
          ) : (
            <form
              action={assignProjectMember}
              className="flex flex-wrap items-center gap-3"
            >

              <input
                type="hidden"
                name="project_id"
                value={projectId}
              />

              <select
                name="user_id"
                defaultValue=""
                required
                aria-label="Select project member"
                className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="" disabled>
                  Select a member
                </option>

                {staffOptions.length > 0 && (
                  <optgroup label="Agency staff">
                    {staffOptions.map(member => (
                      <option
                        key={member.user_id}
                        value={member.user_id}
                      >
                        {profileNames.get(member.user_id) ?? 'Unnamed member'}
                        {' — '}
                        {ROLE_LABELS[member.role]}
                      </option>
                    ))}
                  </optgroup>
                )}

                {clientOptions.length > 0 && (
                  <optgroup label="Client company members">
                    {clientOptions.map(member => (
                      <option
                        key={member.user_id}
                        value={member.user_id}
                      >
                        {profileNames.get(member.user_id) ?? 'Unnamed member'}
                      </option>
                    ))}
                  </optgroup>
                )}

              </select>

              <Button type="submit">
                Assign member
              </Button>

            </form>
          )}

          <p className="text-xs text-muted-foreground">
            Only active agency staff and clients belonging
            to this project's client company can be assigned.
          </p>

        </div>
      )}

    </section>
  )
}