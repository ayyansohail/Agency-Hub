# AgencyHub — Team Guide

Short version. All commands go into **PowerShell** (Windows key → type
`powershell` → Enter).

If PowerShell says **"running scripts is disabled"**, use `npm.cmd`
instead of `npm` everywhere below.

---

## 1. Two ways to add your work

### A. You have the project on your laptop (anyone writing code)

Every time you work:

```
cd ~\Documents\Agency-Hub
git pull
```

Make your changes. Then check it builds, and push:

```
npm run build
git add .
git commit -m "what you did"
git push
```

- **Never push if the build shows an error.** A broken push breaks the live
  site for everyone. Fix it or ask Moiz first.
- If push says **rejected**, someone pushed before you. Run `git pull`,
  then `git push` again.
- If `git pull` says there's a **conflict**, stop and message Moiz. Don't
  try to fix it yourself.

### B. You don't have the project set up (documents, minutes, test cases)

1. Open **github.com/ayyansohail/Agency-Hub**
2. Go into the folder your file belongs in (documents go in `docs`)
3. **Add file → Upload files** → drag your file in
4. **Commit changes**

No setup, no commands.

---

## 2. First-time setup (only for option A, once)

1. Install **Node.js LTS** from nodejs.org and **Git** from git-scm.com,
   default options for both
2. Then:

```
git config --global user.name "Your Name"
git config --global user.email "your@email.com"
cd ~\Documents
git clone https://github.com/ayyansohail/Agency-Hub.git
cd Agency-Hub
npm install
```

3. Save the `.env.local` file Moiz sends you into `Documents\Agency-Hub`.
   The name must be exactly `.env.local` — Windows sometimes adds `.txt`.
4. Run `npm run dev` and open **http://localhost:3000**. Ctrl+C stops it.

---

## 3. Who owns which files

Only edit your own files. If you need to change someone else's, ask them.

| Person | Files |
|---|---|
| **Moiz** | `lib\*`, `supabase\migrations\*`, login, register, invitations, profile pages, client portal, deliverables (upload, review, version history), dashboard, `app\(agency)\tasks\board\` (drag-and-drop board and status rules), `app\(agency)\messages\` |
| **Bilal** | `app\(agency)\clients\`, `app\(agency)\projects\`, `app\(agency)\tasks\` (not `board\`), `app\(agency)\time\`, `app\(agency)\reports\`, `components\task-form.tsx` |
| **Hadi** | Team page member buttons (role, deactivate, revoke), `app\(agency)\activity\`, `components\client-visibility.tsx` |
| **Mujtaba** | Task assignment and task list in `app\(agency)\tasks\page.tsx` |
| **Ayaan** | `docs\` test cases, `.github\workflows\` |

### Files two people share

Agree who goes first. The second person runs `git pull` before starting.

| File | Who | Who goes first |
|---|---|---|
| `app\(agency)\team\page.tsx` | Moiz, Hadi | Moiz (already done) |
| `app\(agency)\tasks\page.tsx` | Mujtaba, Bilal | Bilal's task form first |
| `app\(agency)\projects\[id]\page.tsx` | Bilal, Hadi | Bilal's page first |
| `lib\task-status.ts` | Moiz (made it), Bilal (my-tasks view uses it) | Already done — import it, don't copy it |

---

## 4. Before asking an AI for code

Paste in **`CONTEXT.md`** and **`app\(agency)\team\page.tsx`** along with
your task. Without them the AI invents its own table names and the code
won't work with ours.

---

## 5. Rules

- **Never** commit or share `.env.local`, and never paste it into any AI.
- **Never** `select('*')` from `profiles` — it fails. Name the columns.
- Build before every push.
- A database change goes in a new file in `supabase\migrations\`, named with
  the next free number. Tell Moiz before running it in Supabase.
- In a `'use client'` component, import `createClient` from
  `@/lib/supabase-browser`, not `@/lib/supabase`.

---

## 6. Test accounts

Password for all: `123456`

| Email | Role |
|---|---|
| `owner@northline.test` | Agency Owner |
| `manager@northline.test` | Project Manager |
| `employee@northline.test` | Employee |
| `client@northline.test` | Client (Northstar Ltd) |
| `owner@brightside.test` | Owner of a second agency |
| `client@brightside.test` | Client of the second agency |

Each account asks for a phone number the first time you log in. Enter any
valid number, such as `+92 300 0000001`.

Brightside exists on purpose: a Northline account must never see anything
of Brightside's, and the other way round.
