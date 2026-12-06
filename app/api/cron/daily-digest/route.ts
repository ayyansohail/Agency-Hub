import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

/**
 * Morning email job (US-20, FR-COM-04, FR-COM-05, FR-COM-06).
 *
 * Vercel runs this once a day (see vercel.json) and sends each person:
 *
 *   Daily digest      one summary of what needs them: tasks due today or
 *                     tomorrow, overdue tasks, and deliverables waiting on
 *                     clients (owners/managers) or on them (clients).
 *                     Only when there's something to say. Users can turn
 *                     it off (notification_preferences.daily_digest).
 *
 *   Deadline reminder for people who turned the digest off: just their
 *                     due-soon and overdue tasks. FR-COM-06 says these
 *                     can't be turned off, because they need action.
 *
 * Review requests and client decisions are already emailed the moment
 * they happen, so they are only summarised here, never re-sent alone.
 *
 * Security: no one is signed in when this runs, so it proves itself with
 * CRON_SECRET. Vercel sends it automatically as "Authorization: Bearer …";
 * the database function checks it again before returning anything
 * (migration 013_digest.sql).
 *
 * Manual run (PowerShell, app running locally):
 *   curl.exe -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/daily-digest
 * Returns a count of what was sent; never the emails themselves.
 */

export const dynamic = 'force-dynamic'

type Item = { title: string; project: string; due?: string; version?: number; sent?: string }

type Row = {
  email: string
  full_name: string | null
  org_name: string
  member_role: string
  digest_enabled: boolean
  due_soon: Item[]
  overdue: Item[]
  waiting_on_clients: Item[]
  waiting_for_you: Item[]
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function shortDate(value?: string) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(value)
  )
}

function section(heading: string, items: Item[], describe: (item: Item) => string) {
  if (items.length === 0) return ''
  const rows = items
    .map(
      (item) =>
        `<li style="margin:0 0 6px;">${describe(item)}</li>`
    )
    .join('')
  return `
    <p style="margin:20px 0 8px;font-size:14px;font-weight:600;">${heading} (${items.length})</p>
    <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.5;">${rows}</ul>`
}

const task = (item: Item) =>
  `<strong>${escapeHtml(item.title)}</strong> · ${escapeHtml(item.project)} · due ${shortDate(item.due)}`

const version = (item: Item) =>
  `<strong>${escapeHtml(item.title)} v${item.version}</strong> · ${escapeHtml(item.project)} · sent ${shortDate(item.sent)}`

function buildEmail(row: Row, site: string, kind: 'digest' | 'reminder') {
  const name = (row.full_name ?? '').split(' ')[0] || 'there'
  const isClient = row.member_role === 'client'
  const link = `${site}${isClient ? '/portal' : '/dashboard'}`

  const body =
    kind === 'digest'
      ? section('Due today or tomorrow', row.due_soon, task) +
        section('Overdue', row.overdue, task) +
        section('Waiting on clients', row.waiting_on_clients, version) +
        section('Waiting for your review', row.waiting_for_you, version)
      : section('Due today or tomorrow', row.due_soon, task) + section('Overdue', row.overdue, task)

  const count =
    kind === 'digest'
      ? row.due_soon.length + row.overdue.length + row.waiting_on_clients.length + row.waiting_for_you.length
      : row.due_soon.length + row.overdue.length

  const subject =
    kind === 'digest'
      ? `Your AgencyHub summary: ${count} ${count === 1 ? 'item needs' : 'items need'} attention`
      : `Deadline reminder: ${count} ${count === 1 ? 'task' : 'tasks'} due or overdue`

  const footer =
    kind === 'digest'
      ? 'You get this summary each morning when something needs you. You can turn it off on your Profile page.'
      : 'Deadline reminders are always sent, even with the daily summary turned off.'

  const html = emailLayout(`
    <p style="margin:0 0 4px;font-size:16px;font-weight:600;">Good morning, ${escapeHtml(name)}</p>
    <p style="margin:0;font-size:14px;color:#555;">${escapeHtml(row.org_name)}</p>
    ${body}
    <div style="margin:24px 0 16px;">${emailButton(isClient ? 'Open your portal' : 'Open AgencyHub', link)}</div>
    <p style="margin:0;font-size:12px;color:#8a8a8a;">${footer}</p>
  `)

  return { subject, html, count }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 401 })
  }

  // No signed-in user here, so a plain client with no session; the
  // database function itself checks the secret.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { data, error } = await supabase.rpc('daily_digest_data', { p_secret: secret })
  if (error) {
    console.error('[daily-digest] could not load data:', error.message)
    return NextResponse.json({ error: 'Could not load digest data' }, { status: 500 })
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const result = { digests: 0, reminders: 0, nothingToSend: 0, failed: 0 }

  for (const row of (data ?? []) as Row[]) {
    const kind = row.digest_enabled ? 'digest' : 'reminder'
    const email = buildEmail(row, site, kind)

    if (email.count === 0) {
      result.nothingToSend++
      continue
    }

    const sent = await sendEmail({ to: row.email, subject: email.subject, html: email.html })
    if (!sent.ok) result.failed++
    else if (kind === 'digest') result.digests++
    else result.reminders++
  }

  console.info('[daily-digest]', result)
  return NextResponse.json(result)
}
