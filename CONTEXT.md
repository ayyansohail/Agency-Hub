# AgencyHub — Project Context

**For AI assistants (ChatGPT, Codex, Claude, Copilot …) and for teammates.**
Give this whole file to your AI together with your task before it writes
any code. It describes the real product, database and code conventions, so
the code that comes back fits what already exists.

Last updated: 6 December 2026 (after US-20 and Bilal's client companies).

---

## 1. What AgencyHub is

A web platform for creative agencies. An agency registers, invites its
team and its clients, and runs every project in one place:

- **Staff** plan tasks, track deadlines, upload work and talk internally.
- **Each client** gets a separate, simple portal showing only their own
  projects, where they review work and either approve it or ask for changes.

Many agencies use the same app ("multi-tenant"). One agency can never see
another agency's data.

**The governing rule: everything is internal by default.** Nothing reaches
a client unless an owner or project manager deliberately makes it visible.

### The four roles

| Role (`member_role`) | Label in the app | What they can do |
|---|---|---|
| `owner` | Agency Owner | Everything in their agency: invite, manage members, settings |
| `manager` | Project Manager | Projects, tasks, assigning work, choosing what clients see, inviting |
| `employee` | Employee | Work on tasks assigned to them, upload deliverables, message |
| `client` | Client | Only their own company's projects: review, approve, request changes, message |

Owners and managers are called **admins** in the code (`isAdmin()`); owners,
managers and employees together are **staff** (`isStaff()`).

---

## 2. How the product works (the main flows)

1. **Register** (`/register`): someone creates an agency and becomes its
   owner. A phone number is required for everyone.
2. **Invite** (`/team/invite`): an owner or manager invites people by email
   with a role. A client invite also names the client company.
3. **Accept** (`/invite/[token]`): the person creates an account (or logs
   in) and joins the agency. Clients are added automatically to all of
   their company's projects.
4. **Sign in** (`/login`): staff land on `/dashboard`, clients on
   `/portal`. Anyone without a phone number is sent to `/complete-profile`
   first.
5. **Tasks** (`/tasks`, `/tasks/new`, `/tasks/board`): admins create
   tasks with assignee, due date and priority; the assignee gets an email.
   Tasks move through statuses on a drag-and-drop board under fixed rules
   (section 7).
6. **Deliverables** (`/deliverables`): staff create a deliverable, upload
   files as a new version (v1, v2 …), then **send it for review**. Clients
   on that project get an email.
7. **Client review** (`/portal/deliverables/[id]`): the client sees the
   files and clicks **Approve** or **Request changes** (a note is
   required). The agency gets an email straight away. Every version and
   decision is kept forever as history.
8. **Messages** (`/messages`, `/portal/messages`): one conversation per
   project, updating live. Staff messages are **Internal** unless unticked;
   clients never see internal ones.
9. **Dashboards:** staff see deadlines, overdue work and what's waiting on
   clients (`/dashboard`); clients see their project's status,
   deliverables and visible tasks (`/portal/projects/[id]`).

### Screenshots of the current app

| Agency dashboard | Task board |
|---|---|
| ![Agency dashboard](docs/screenshots/agency-dashboard.png) | ![Task board](docs/screenshots/task-board.png) |

| Client project page | Accept invitation |
|---|---|
| ![Client project page](docs/screenshots/client-project-page.png) | ![Accept invitation](docs/screenshots/accept-invitation.png) |

New pages should look like these: same layout, spacing and components.

---

## 3. What is built and what is left

### Built (do not rebuild — import and reuse)

| Story | What it is | Where |
|---|---|---|
| US-01 | Register, log in, forgot / reset password | `app/register`, `app/login`, `app/forgot-password`, `app/reset-password`, `app/auth/confirm` |
| US-02 | Invite staff and clients by email | `app/(agency)/team/invite` |
| US-03 | Accept invitation, role-based landing, client portal shell | `app/invite/[token]`, `app/(client)` |
| US-07 | Create, edit, assign, archive tasks; task list with filters | `app/(agency)/tasks` (list, `new`, `[id]/edit`), `components/task-form.tsx` |
| US-08 | Drag-and-drop task board | `app/(agency)/tasks/board`, `components/task-board.tsx` |
| US-10 (part) | Task status rules | `lib/task-status.ts` |
| US-12, US-13 | Upload deliverable versions, send for review, client email | `app/(agency)/deliverables` |
| US-14–16 | Client reviews, approves, requests changes | `app/(client)/portal/deliverables/[id]` |
| US-17 | Version history (agency and client) | `components/version-history.tsx`, `app/(agency)/deliverables/[id]` |
| US-18 | Live project messages | `app/(agency)/messages`, `app/(client)/portal/messages`, `components/message-thread.tsx` |
| US-20 | Immediate emails (reviews, decisions, assignments) + daily digest and deadline reminders each morning | actions above; `app/api/cron/daily-digest`, `vercel.json` |
| US-05 (part) | Client companies: list, create, view, edit, archive, with optional contact phone (Bilal) | `app/(agency)/clients` |
| US-23 | Client project page | `app/(client)/portal/projects/[id]` |
| US-24 | Agency dashboard | `app/(agency)/dashboard` |
| US-28 | Phone number for every user; optional client company phone | `app/complete-profile`, profile pages, team page, `app/(agency)/clients` |

**Daily digest:** Vercel runs `/api/cron/daily-digest` every morning at
08:00 Pakistan time (03:00 UTC). It asks the database function
`daily_digest_data()` who needs what, then emails a summary to everyone
with something due, overdue or waiting. People who turned the digest off
still get deadline reminders (FR-COM-06).

Also built: profile pages (`/profile`, `/portal/profile`), team page
(`/team`), `/no-agency` (signed in but in no agency).

### Left to build

The agency menu already links to **Clients, Projects, Activity, Reports
and Settings**, but those pages don't exist yet — they show a 404 until
someone builds them.

| Story | What it needs | Owner | Build in | Database already has |
|---|---|---|---|---|
| US-04 | Owner changes a member's role, deactivates them, revokes pending invitations | Hadi | buttons on `app/(agency)/team/page.tsx` | `memberships.role`, `memberships.is_active`, `invitations.status = 'revoked'` |
| US-05 (rest) | Projects: list, create, edit, archive; add people to a project (client companies are done) | Bilal | `app/(agency)/projects` | `projects`, `project_members` |
| US-06 | Admin controls what clients see: task / file / message visibility, show assignee name per project | Hadi | `components/client-visibility.tsx`, project page | `tasks.client_visible`, `projects.show_assignee_to_client` |
| US-09 | Calendar view of tasks by due date (list view already exists at `/tasks`) | see Trello | `app/(agency)/tasks/calendar` | `tasks.due_date` |
| US-10 (rest) | "My tasks": the signed-in employee's tasks ordered by due date | Bilal | `app/(agency)/tasks/mine` | use `lib/task-status.ts` and the board's `moveTask` action |
| US-11 | Comments on tasks, Internal by default | see Trello | a task detail page | `task_comments` (with `internal_only`) |
| US-19 | Activity feed per project | Hadi | `app/(agency)/activity` | `activity_log` — **nothing writes to it yet**, see note below |
| US-21 | Log time against tasks; edit / delete own entries | Bilal | `app/(agency)/time` | `time_entries` |
| US-22 | Weekly workload per employee (open, due this week, overdue, hours vs 40 h) | Bilal | `app/(agency)/reports` | `tasks`, `time_entries` |
| US-25 | Agencies fully isolated | Ayaan (test only) | — | enforced by RLS already |
| US-26 | User turns the daily digest off (the digest already respects the setting) | see Trello | a switch on the profile pages | `notification_preferences.daily_digest` (no row = on) |
| US-27 | Meeting link on a project, visible to the client | with US-05 | project form + client project page | `projects.meeting_link` |

**Note for US-19:** the activity feed needs events recorded first (e.g.
"v5 approved", "task moved to Done"). Two options: insert into
`activity_log` from each server action, or (cleaner) add database
triggers in a new migration that record events automatically. Agree it
with Moiz before starting, because it touches existing actions.

---

## 4. Tech stack

- **Next.js 16** (App Router, TypeScript, server components and server actions)
- **Tailwind CSS v4** + **shadcn/ui** components in `components/ui`
- **Supabase**: Postgres database, Auth, Storage (files), Realtime (live messages)
- **Email**: Gmail SMTP through Nodemailer, in `lib/email.ts`
- **Vercel**: hosting; every push to `main` deploys automatically

Next.js 16 quirks that matter:

- The request middleware file is **`proxy.ts`** at the root (it refreshes
  the login session). Don't create `middleware.ts`.
- `params` and `searchParams` in pages are **Promises** — `await` them.
- **Never call `revalidatePath()` right before `redirect()`** in a server
  action. In this version the browser gets stuck on the old page. Just
  `redirect()`.
- A `page.tsx` may only export its default component (plus Next's
  reserved names). Put shared constants and types in `components/` or `lib/`.

---

## 5. Folder structure

```
proxy.ts                              keeps the login session fresh
app/
  page.tsx                            landing page
  login/  register/  forgot-password/  reset-password/
  auth/confirm/route.ts               email links (password reset) land here
  complete-profile/                   forces a phone number (US-28)
  no-agency/                          signed in, but not in any agency
  invite/[token]/                     accept an invitation
  api/test-email/route.ts             development-only email check
  api/cron/daily-digest/route.ts      morning digest + deadline reminders (US-20)

  (agency)/                           staff area, sidebar layout
    layout.tsx                        requireStaff() + sidebar
    dashboard/                        US-24
    tasks/                            list (US-07), new/, [id]/edit/, board/ (US-08)
      actions.ts                      createTask, updateTask, archiveTask
      options.ts                      loadTaskFormOptions (projects + staff)
      board/actions.ts                moveTask (status rules)
    deliverables/                     list, [id]/ history, [id]/upload/
    messages/                         project messages + postMessage action
    team/                             members, phones, invite/
    profile/

  (client)/                           client portal, tabs layout
    layout.tsx                        requireClient() + agency name + tabs
    portal/                           home (their projects + waiting reviews)
      projects/[id]/                  US-23
      deliverables/[id]/              US-14/15/16 review + actions
      messages/                       US-18
      profile/

components/
  ui/                                 shadcn components (button, input, table …)
  agency-nav.tsx  portal-nav.tsx      menus
  task-form.tsx   task-board.tsx      tasks
  upload-form.tsx version-status.tsx  version-history.tsx   deliverables
  message-thread.tsx  live-refresh.tsx                      messages
  profile-form.tsx

lib/
  supabase.ts           server database client
  supabase-browser.ts   browser database client ('use client' files only)
  auth.ts               who is signed in, role checks, redirects
  permissions.ts        what each role may do
  task-status.ts        task statuses and allowed moves
  storage.ts            file limits, allowed types, signed download links
  email.ts              sending email (server only)
  validation.ts         phone number checks
  utils.ts              cn() class helper

supabase/migrations/    database changes, run in order (section 6)
docs/                   test cases, screenshots
```

---

## 6. Database

Supabase Postgres. Every agency-owned table has an **`org_id`** (the
agency). All ids are `uuid`. Timestamps are `timestamptz`, dates are `date`.

### Tables

```
profiles                one per user (id = auth user id)
  id, full_name, phone*, avatar_url, timezone, is_platform_admin, created_at
  * phone can't be selected directly — see "Phone numbers" below

organizations           an agency
  id, name, slug, logo_url, accent_color, is_active, created_at

memberships             a user's role in an agency
  id, org_id, user_id, role, client_id, is_active, created_at
  role: owner | manager | employee | client
  client_id: the client company, only when role = client

invitations             pending invites
  id, org_id, email, role, client_id, token, status, invited_by,
  expires_at, accepted_at, created_at
  status: pending | accepted | revoked | expired

client_companies        the agency's clients
  id, org_id, company_name, contact_email, contact_phone, is_archived, created_at

projects
  id, org_id, client_id, name, description, status, start_date, due_date,
  included_revision_rounds, show_assignee_to_client, meeting_link,
  is_archived, created_at
  status: planning | in_progress | in_review | blocked | completed | archived

project_members         who is on a project (used for CLIENT access)
  id, project_id, user_id, created_at

tasks
  id, org_id, project_id, title, description, status, priority, assignee_id,
  due_date, position, client_visible (default false), is_archived,
  created_by, created_at
  status:   todo | in_progress | in_review | blocked | done
  priority: low | medium | high | urgent

task_comments           (not used yet — US-11)
  id, org_id, task_id, author_id, body, internal_only (default true), created_at

deliverables            a piece of work for a project
  id, org_id, project_id, task_id, title, created_at

deliverable_versions    each upload round (v1, v2 …)
  id, org_id, deliverable_id, version_no, submitted_by, submission_note,
  approval_status, submitted_at, created_at
  approval_status: draft | submitted | changes_requested | approved | superseded

version_files           files in a version (stored in Storage)
  id, org_id, version_id, storage_path, file_name, mime_type, size_bytes, created_at

approvals               client decisions on a version
  id, org_id, version_id, actor_id, decision, note, created_at
  decision: approved | changes_requested   (note required for changes)

messages                project conversation
  id, org_id, project_id, author_id, body, internal_only (default true), created_at

activity_log            (not used yet — US-19)
  id, org_id, project_id, actor_id, verb, entity_type, entity_id, meta,
  client_visible, created_at

time_entries            (not used yet — US-21)
  id, org_id, task_id, user_id, entry_date, minutes, note, created_at

checkins                (not used)
  id, org_id, user_id, entry_date, did, doing, blockers, created_at

notifications           (not used — in-app notification list, FR-COM-07, not built)
  id, org_id, user_id, type, payload, is_urgent, read_at, created_at

notification_preferences  read by the digest (US-20); switch to come (US-26)
  user_id, daily_digest (default true)

webhook_endpoints       (not used)
  id, org_id, url, events, is_active
```

**Relationships:** an agency has many memberships, client companies and
projects. A client company has many projects. A project has many tasks,
deliverables and messages. A deliverable has many versions; a version has
many files and approvals.

**Foreign key names you'll need in joins:** tasks has two links to
profiles, so name the one you want:
`assignee:profiles!tasks_assignee_id_fkey(full_name)`.

### Who can see what (row-level security)

The database itself enforces access with RLS policies on **every** table.
A query can only ever return rows the signed-in person is allowed to see —
even if the code forgets a filter. Still add `.eq('org_id', membership.orgId)`
on staff queries for clarity.

- Staff see everything in their own agency.
- Clients see only projects they're a member of (`project_members`), and
  within them only: tasks with `client_visible = true`, messages and
  comments with `internal_only = false`, and deliverable versions that
  have been sent (never drafts).
- Clients never see `client_companies`, `time_entries`, other clients'
  projects or any other agency.
- Only owners and managers can create or edit projects, clients and task
  assignments; any staff member can create a task for themselves.
- Task status can be changed by an admin or the task's assignee.

Helper functions used by the policies (you can call some yourself):

| Function | Returns |
|---|---|
| `my_org_ids()` | agencies the user belongs to |
| `is_staff(org)` / `is_admin_of(org)` | is the user staff / owner-or-manager there |
| `my_project_ids()` | projects the user may see (all agency projects for staff; member projects for clients) |
| `is_client_on(project)` | is the user a client on that project |

### Functions the app calls with `supabase.rpc(...)`

| Function | What it does | Added in |
|---|---|---|
| `create_agency(...)` | registers an agency + owner membership | 005 |
| `my_phone()` | your own phone number | 006 |
| `member_phones(p_org)` | team phone numbers (empty for clients) | 006 |
| `set_member_phone(p_org, p_user, p_phone)` | owner edits someone's phone | 006 |
| `get_invitation(p_token)` | invitation details on the accept page | 007 |
| `accept_invitation(p_token)` | joins the agency; clients auto-added to company projects | 007 |
| `project_client_emails(p_project)` | client emails for review notifications | 008 |
| `version_agency_emails(p_version)` | agency emails for decision notifications | 008 |
| `review_version(p_version, p_decision, p_note)` | client approves / requests changes | 009 |
| `member_email(p_org, p_user)` | a staff member's email, for assignment emails (admins only) | 012 |
| `daily_digest_data(p_secret)` | everything the morning email needs, per member; only with `CRON_SECRET` | 013 |

**Users' email addresses live in Supabase Auth, not in a table.** To email
someone, use one of the functions above, or add a new one in a migration.

### Phone numbers (US-28)

`profiles.phone` is required for every user (enforced by the app at
`/complete-profile`). The column **can't be selected directly** so clients
can't read staff numbers:

```ts
const { data: phone } = await supabase.rpc('my_phone')                         // own number
const { data } = await supabase.rpc('member_phones', { p_org: membership.orgId }) // team numbers
await supabase.from('profiles').update({ phone }).eq('id', user.id)            // save own
```

**Never `select('*')` from `profiles`** — it fails. Name the columns:
`profiles(full_name)`. Validate any phone with `checkPhone()` from
`lib/validation.ts`. `client_companies.contact_phone` is optional.

### File storage

Private Storage bucket **`deliverables`** (25 MB per file, 100 MB per
version). Path: `{org_id}/{deliverable_id}/{upload_id}/{file name}`.
Files upload from the browser straight to Storage, then a server action
records the version. Downloads use 15-minute signed links
(`signedUrls()` in `lib/storage.ts`).

### Migrations (all have been run in Supabase)

| File | What it did |
|---|---|
| `001_schema.sql` | all tables, enums, new-user trigger |
| `002_rls.sql` | security policies + helper functions |
| `003_seed.sql` | test agencies and accounts |
| `004_performance.sql` | faster policies, indexes |
| `005_create_agency.sql` | `create_agency()` for registration |
| `006_phone.sql` | phone numbers + phone functions |
| `007_invitations.sql` | invitation functions |
| `008_storage.sql` | file bucket, storage rules, notification email functions |
| `009_review.sql` | `review_version()`, staff-only version edits |
| `010_messages.sql` | stricter message rules (clients can't post internal) |
| `011_realtime.sql` | messages added to Realtime |
| `012_task_email.sql` | `member_email()` |
| `013_digest.sql` | `daily_digest_data()` + private `app_secrets` table holding the cron password |

**To change the database:** create the next file
(`014_something.sql`), make it safe to run twice (`if not exists`,
`create or replace`, `drop policy if exists`), and send it to Moiz to run
in Supabase. Never edit an old migration.

---

## 7. Task status rules (SRS 7.3)

| From | Can move to | Who |
|---|---|---|
| To Do | In Progress, Blocked | assignee or admin |
| In Progress | In Review, Blocked, To Do | assignee or admin |
| In Review | Done, In Progress | **admin only** (manager sign-off) |
| Blocked | To Do, In Progress | assignee or admin |
| Done | nothing — final | — |

Always use `lib/task-status.ts` (`moveProblem()`, `TASK_STATUSES`,
`TASK_STATUS_LABELS`) — never copy these rules. To change a status, call
`moveTask(taskId, newStatus)` from `app/(agency)/tasks/board/actions.ts`.

---

## 8. Code to reuse

### Database clients

```ts
// server components and server actions
import { createServerSupabase } from '@/lib/supabase'
const supabase = await createServerSupabase()

// 'use client' components only
import { createClient } from '@/lib/supabase-browser'
```

### Who is signed in — `lib/auth.ts`

```ts
import { requireStaff, requireAdmin, requireClient, requireMembership } from '@/lib/auth'

const { user, membership } = await requireStaff()   // staff only; clients go to /portal
// requireAdmin()  → owner/manager only
// requireClient() → clients only
// requireMembership() → any role

user:       { id, email, fullName, phone, phoneMissing, timezone }
membership: { id, orgId, orgName, orgSlug, role, clientId }
```

### Permissions — `lib/permissions.ts`

`isStaff`, `isClient`, `isAdmin`, `canInviteUsers`, `canManageMembers`
(owner only), `canCreateProject`, `canEditProject`, `canManageClients`,
`canAssignToProject`, `canSetClientVisibility`, `canCreateTask`,
`canAssignTask`, `canUpdateTaskStatus`, `canUploadDeliverable`,
`canLogTime`, `canViewTeamWorkload`, `canViewTimeReports`,
`canEditAgencySettings`, `ROLE_LABELS`. Each takes a role and returns
true / false. Use them to show or hide buttons **and** re-check inside
server actions.

### Email — `lib/email.ts` (server only)

```ts
import { sendEmail, emailLayout, emailButton } from '@/lib/email'
await sendEmail({
  to: email,
  subject: 'New task for you: Logo concepts',
  html: emailLayout(`<p>…</p>${emailButton('Open', url)}`),   // emailButton(label, url)
})
```

`sendEmail` never throws; it returns `{ ok }`. Escape any user text you
put into the HTML. Links use `process.env.NEXT_PUBLIC_SITE_URL`.

### Validation — `lib/validation.ts`

`checkPhone(value)` → `{ ok: true, phone }` or `{ ok: false, error }`.

### The standard page

```tsx
import { requireStaff } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'
import { canCreateProject } from '@/lib/permissions'
import { Button } from '@/components/ui/button'

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { membership } = await requireStaff()
  const { error, saved } = await searchParams
  const supabase = await createServerSupabase()

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, status, due_date, client_companies(company_name)')
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .order('due_date')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        {canCreateProject(membership.role) && <Button>New project</Button>}
      </div>
      {/* error / saved message, empty state, table */}
    </div>
  )
}
```

### The standard server action

```ts
'use server'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'

export async function createProject(formData: FormData) {
  const { membership } = await requireAdmin()          // 1. check the role
  const name = String(formData.get('name') ?? '').trim()
  if (!name) redirect('/projects/new?error=' + encodeURIComponent('Give the project a name'))

  const supabase = await createServerSupabase()
  const { error } = await supabase
    .from('projects')
    .insert({ org_id: membership.orgId, name })        // 2. always set org_id
  if (error) redirect('/projects/new?error=' + encodeURIComponent('Could not create the project'))

  redirect('/projects?saved=' + encodeURIComponent('Project created'))  // 3. no revalidatePath
}
```

**Best examples to copy from:** `app/(agency)/tasks/` (list with filters,
form, actions, validation) and `app/(agency)/deliverables/`.

---

## 9. Look and feel

Plain, quiet, functional — like Linear or Supabase. Match the screenshots
in section 2.

- Components from `components/ui` only: `button`, `input`, `label`,
  `textarea`, `select`, `card`, `table`, `badge`, `dialog`,
  `dropdown-menu`, `avatar`, `separator`, `sonner`. (A styled native
  `<select>` is fine in forms, as in `components/task-form.tsx`.)
- Colours only through tokens: `bg-background`, `bg-muted`, `text-foreground`,
  `text-muted-foreground`, `border-border`, `text-destructive`. Never raw
  colours like `bg-slate-50`.
- Page title: `text-2xl font-semibold tracking-tight`. Sections:
  `space-y-6`. Lists: a bordered box with rows, or the `table` component.
- Every list needs an **empty state** ("No projects yet.") and errors in
  plain words — never a raw database error.
- Dates shown like "12 Nov"; headings in sentence case; buttons start with
  a verb ("New project").
- **Client portal:** no sidebar, tabs only (Home · Messages · Profile), the
  agency's name at the top, no internal words, must work on a phone.

---

## 10. Rules

1. Only edit files in your own area (see `TEAM_GUIDE.md`). Need a change
   elsewhere? Ask the owner.
2. Check the role in **every** server action, even if the button is hidden.
3. Always set `org_id` on inserts. Never trust ids sent from the browser
   without checking they belong to this agency.
4. New things a client could see default to **Internal**.
5. Archive, don't delete (`is_archived = true`) for projects, tasks and clients.
6. No `revalidatePath()` before `redirect()`.
7. `'use client'` files import from `@/lib/supabase-browser`, never
   `@/lib/supabase` or `@/lib/email`.
8. Database changes only through a new migration file, run by Moiz.
9. `npm run build` must pass before every push.
10. Never put `.env.local`, passwords or keys into an AI or into git.

---

## 11. Environment (`.env.local`)

| Name | What | Who has it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address | everyone, Vercel |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public key | everyone, Vercel |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` on laptops; the live address on Vercel | everyone, Vercel |
| `GMAIL_USER` | the Gmail the app sends from | Moiz, Vercel |
| `GMAIL_APP_PASSWORD` | that Gmail's app password | Moiz, Vercel |
| `CRON_SECRET` | password for the morning email job; must match `app_secrets` in Supabase | Moiz, Vercel |

Without the two Gmail values the app still works; it just doesn't send
emails. The app does not use a Supabase service role key.

---

## 12. Test accounts

Password for all: `123456`

| Email | Role |
|---|---|
| `owner@northline.test` | Agency Owner (Nadia) — Northline Creative Collective |
| `manager@northline.test` | Project Manager (Sam) |
| `employee@northline.test` | Employee (Alex) |
| `client@northline.test` | Client — Northstar Ltd |
| `owner@brightside.test` | Owner of a second agency |
| `client@brightside.test` | Client of the second agency |

`.test` addresses can't receive email. First login asks for a phone
number — any valid one works (`+92 300 0000001`). Brightside exists to
prove that agencies can't see each other's data.
