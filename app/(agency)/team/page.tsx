import Link from 'next/link'
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import {
  canInviteUsers,
  canManageMembers,
  isAdmin,
  ROLE_LABELS,
  type MemberRole,
} from '@/lib/permissions'
import { updateMemberPhone } from './actions'
import { changeMemberRole, deactivateMember, revokeInvitation } from './member-actions'
import { ConfirmButton } from './confirm-button'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/**
 * REFERENCE PAGE — Team (FR-AUTH-03, 04, 07)
 *
 * This is the pattern every agency page follows. Copy its structure:
 *
 *   1. requireStaff() / requireAdmin() first — auth and role gate
 *   2. createServerSupabase() and fetch — RLS scopes the rows, you don't
 *   3. Guard privileged queries with a permission check
 *   4. Page header: h1 on the left, primary action on the right
 *   5. Section heading, then content
 *   6. Empty state inside a bordered card when there is nothing to show
 *
 * Note on emails: a member's email lives in auth.users, which RLS does
 * not expose to the browser. We show the name and role instead. Pending
 * invitations DO carry an email, because we stored it ourselves.
 *
 * Note on phone numbers (US-28): profiles.phone can't be selected
 * directly. member_phones() returns them, and only to staff of this
 * agency (NFR-SEC-09). Only the owner sees the edit box.
 *
 * US-04: the owner also sees a role dropdown, a Deactivate button and a
 * Revoke button on pending invitations (see member-actions.ts).
 */

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

function RoleBadge({ role }: { role: MemberRole }) {
  return (
    <Badge variant={role === 'client' ? 'outline' : 'secondary'}>
      {ROLE_LABELS[role]}
    </Badge>
  )
}

function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-border p-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  )
}

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { user, membership } = await requireStaff()
  const { error, saved } = await searchParams
  const canEditPhones = canManageMembers(membership.role)
  // US-04: only the owner can change roles, deactivate and revoke.
  const canManage = canManageMembers(membership.role)
  const supabase = await createServerSupabase()

  // RLS already limits memberships to this user's agencies, but filtering
  // explicitly keeps the query honest and readable.
  const { data: members } = await supabase
    .from('memberships')
    .select(
      'id, user_id, role, is_active, created_at, profiles(full_name), client_companies(company_name)'
    )
    .eq('org_id', membership.orgId)
    .order('created_at', { ascending: true })

  const { data: phoneRows } = await supabase.rpc('member_phones', {
    p_org: membership.orgId,
  })
  const phones = new Map<string, string | null>(
    (phoneRows ?? []).map((row: { user_id: string; phone: string | null }) => [
      row.user_id,
      row.phone,
    ])
  )

  // Only owners and managers may read invitations (BR-03), so don't even
  // ask unless this user qualifies — an employee would get an empty list
  // and a pointless round trip.
  const canSeeInvitations = isAdmin(membership.role)

  const { data: invitations } = canSeeInvitations
    ? await supabase
        .from('invitations')
        .select('id, email, role, status, token, expires_at, created_at')
        .eq('org_id', membership.orgId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
    : { data: null }

  // Invite links shown to owners and managers, so a link can be sent by
  // hand if the email didn't arrive.
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="text-sm text-muted-foreground">
            People with access to {membership.orgName}
          </p>
        </div>

        {canInviteUsers(membership.role) && (
          <Button asChild>
            <Link href="/team/invite">Invite member</Link>
          </Button>
        )}
      </div>

      {error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
          {saved}
        </p>
      )}

      {/* Members */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Members</h2>

        {!members || members.length === 0 ? (
          <EmptyState
            title="No members yet"
            description="Invite your first team member to get started."
            action={
              canInviteUsers(membership.role) ? (
                <Button asChild>
                  <Link href="/team/invite">Invite member</Link>
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Client company</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member: any) => {
                  const name = member.profiles?.full_name || 'Unnamed user'
                  const initials = name
                    .split(' ')
                    .map((part: string) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                  const isSelf = member.user_id === user.id

                  return (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="size-7">
                            <AvatarFallback className="text-xs">
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canManage &&
                        member.is_active &&
                        member.role !== 'client' &&
                        !isSelf ? (
                          <form
                            action={changeMemberRole}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="membershipId"
                              value={member.id}
                            />
                            <select
                              name="role"
                              defaultValue={member.role}
                              aria-label={`Role for ${name}`}
                              className="h-8 rounded-md border border-border bg-background px-2 text-sm"
                            >
                              <option value="owner">{ROLE_LABELS.owner}</option>
                              <option value="manager">{ROLE_LABELS.manager}</option>
                              <option value="employee">{ROLE_LABELS.employee}</option>
                            </select>
                            <Button type="submit" size="sm" variant="outline">
                              Save
                            </Button>
                          </form>
                        ) : (
                          <RoleBadge role={member.role} />
                        )}
                      </TableCell>
                      <TableCell>
                        {canEditPhones ? (
                          <form
                            action={updateMemberPhone}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="userId"
                              value={member.user_id}
                            />
                            <Input
                              name="phone"
                              type="tel"
                              defaultValue={phones.get(member.user_id) ?? ''}
                              placeholder="Not added"
                              minLength={7}
                              maxLength={20}
                              required
                              className="h-8 w-40"
                              aria-label={`Phone number for ${name}`}
                            />
                            <Button type="submit" size="sm" variant="outline">
                              Save
                            </Button>
                          </form>
                        ) : (
                          <span className="text-muted-foreground">
                            {phones.get(member.user_id) ?? '—'}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {member.client_companies?.company_name ?? '—'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(member.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-3">
                          {member.is_active ? (
                            <span className="text-sm text-muted-foreground">
                              Active
                            </span>
                          ) : (
                            <Badge variant="outline">Inactive</Badge>
                          )}
                          {canManage && member.is_active && !isSelf && (
                            <form action={deactivateMember}>
                              <input
                                type="hidden"
                                name="membershipId"
                                value={member.id}
                              />
                              <ConfirmButton
                                message={`Deactivate ${name}? They will lose access to ${membership.orgName}.`}
                              >
                                Deactivate
                              </ConfirmButton>
                            </form>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Pending invitations — admins only */}
      {canSeeInvitations && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Pending invitations
          </h2>

          {!invitations || invitations.length === 0 ? (
            <EmptyState
              title="No pending invitations"
              description="Invitations you send will appear here until they are accepted."
            />
          ) : (
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Invite link</TableHead>
                    {canManage && (
                      <TableHead className="text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((invite: any) => (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">
                        {invite.email}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={invite.role} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(invite.created_at)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(invite.expires_at)}
                      </TableCell>
                      <TableCell>
                        <Input
                          readOnly
                          value={`${siteUrl}/invite/${invite.token}`}
                          className="h-8 w-64 font-mono text-xs"
                          aria-label={`Invite link for ${invite.email}`}
                        />
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <form action={revokeInvitation}>
                            <input
                              type="hidden"
                              name="invitationId"
                              value={invite.id}
                            />
                            <ConfirmButton
                              message={`Revoke the invitation for ${invite.email}? The link will stop working.`}
                            >
                              Revoke
                            </ConfirmButton>
                          </form>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
