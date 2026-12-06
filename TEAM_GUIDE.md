# AgencyHub — Team Guide

One page. Commands go into **PowerShell** (Windows key → type `powershell`
→ Enter). If it says **"running scripts is disabled"**, type `npm.cmd`
instead of `npm`.

---

## 1. First-time setup (once)

1. Install **Node.js LTS** (nodejs.org) and **Git** (git-scm.com) with the
   default options.
2. Run:

```
git config --global user.name "Your Name"
git config --global user.email "your@email.com"
cd ~\Documents
git clone https://github.com/ayyansohail/agency-hub.git
cd agency-hub
npm install
```

3. In the `agency-hub` folder, create a file named exactly **`.env.local`**
   (not `.env.local.txt`) with the 3 lines Moiz sends you:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

4. Run `npm run dev` and open **http://localhost:3000**. `Ctrl + C` stops it.

---

## 2. Every time you work

```
cd ~\Documents\agency-hub
git pull                      ← ALWAYS first: gets everyone's latest work
npm install                   ← only if git pull changed package.json
npm run dev                   ← run the app while you work
```

When you're done (stop the app with `Ctrl + C` first):

```
npm run build                 ← must finish with no red errors
git add .
git commit -m "US-05: clients page"
git push
```

- **Build fails? Don't push.** A broken push breaks the live site for
  everyone. Fix it, or ask your AI with the error message.
- **Push "rejected"?** Someone pushed before you: `git pull`, then `git push`.
- **`git pull` says "conflict"?** Stop and message Moiz. Don't guess.

**Only documents (test cases, minutes)?** No setup needed: on
github.com/ayyansohail/agency-hub open the `docs` folder → **Add file →
Upload files** → **Commit changes**.

---

## 3. Using an AI (ChatGPT, Codex, Claude, Copilot …)

1. `git pull` first, so the AI works on the latest code.
2. Give the AI **`CONTEXT.md`** plus your task. If the AI can open the
   project folder itself (Codex, Copilot, Cursor), start with:
   *"Read CONTEXT.md first and follow it."* If it's a chat (ChatGPT),
   paste CONTEXT.md and one similar existing file, e.g.
   `app\(agency)\tasks\page.tsx` and `app\(agency)\tasks\actions.ts`.
3. Tell it your story number and your folder, e.g. *"Build US-05 in
   app/(agency)/clients only. Don't change other files."*
4. Run it with `npm run dev`, click through it, then build and push.

Never paste **`.env.local`** or any password into an AI.

---

## 4. Who works where

Only edit your own folders. Need something changed elsewhere? Ask the owner.

| Person | Stories left | Folders |
|---|---|---|
| **Bilal** | US-05 clients + projects (with company phone and meeting link), US-10 my tasks, US-21 time, US-22 workload | `app\(agency)\clients\`, `app\(agency)\projects\`, `app\(agency)\tasks\mine\`, `app\(agency)\time\`, `app\(agency)\reports\` |
| **Hadi** | US-04 member management, US-06 client visibility, US-19 activity feed | member buttons on `app\(agency)\team\page.tsx`, `components\client-visibility.tsx`, `app\(agency)\activity\` |
| **Moiz** | US-20 daily digest; database changes | `lib\`, `supabase\migrations\`, everything already built |
| **Ayaan** | Test cases for every story | `docs\` |
| **Mujtaba** | Scrum Master | — |

US-09 calendar, US-11 comments, US-26 and US-27: check Trello for the owner.

**Shared files:** `lib\task-status.ts` and everything in `lib\` belong to
Moiz — import them, don't edit them. Bilal goes first on
`app\(agency)\projects\[id]\`; Hadi adds his visibility controls after
pulling.

---

## 5. Rules

1. `git pull` before you start, `npm run build` before you push.
2. Never commit or share `.env.local`; never paste it into an AI.
3. Database change needed? Ask your AI for a new file in
   `supabase\migrations\` with the next number (013, 014 …) and send it to
   Moiz. Don't run SQL in Supabase yourself.
4. Don't rebuild something that's already listed as built in CONTEXT.md.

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

First login asks for a phone number — enter any, e.g. `+92 300 0000001`.
