import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'

/**
 * Outgoing email for AgencyHub.
 *
 * Everything that sends mail — invitations, notifications, password links —
 * goes through sendEmail() rather than talking to nodemailer directly. That
 * keeps the credentials in one place and means the sender address, footer and
 * error handling only have to be correct once.
 *
 * Delivery is Gmail SMTP using an app password, which needs two environment
 * variables:
 *
 *   GMAIL_USER           noreply.agencyhub@gmail.com
 *   GMAIL_APP_PASSWORD   the 16-character app password from Google
 *
 * This file is server-only. Never import it into a client component: the
 * credentials would end up in the browser bundle.
 */

const FROM_NAME = 'AgencyHub'

let transporter: Transporter | null = null

function getTransporter(): Transporter {
  if (transporter) return transporter

  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD

  if (!user || !pass) {
    throw new Error(
      'Email is not configured. GMAIL_USER and GMAIL_APP_PASSWORD must be set ' +
        'in .env.local (and in the Vercel project settings for the deployed site).'
    )
  }

  // Port 587 with STARTTLS. Port 465 (what service: 'gmail' uses) is
  // blocked on many university and home networks, which shows up as
  // "read ECONNRESET".
  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user, pass },
  })

  return transporter
}

export type SendEmailOptions = {
  /** Recipient address. */
  to: string
  /** Subject line. */
  subject: string
  /** The message body as HTML. */
  html: string
  /**
   * Plain-text fallback for mail clients that do not render HTML. If it is
   * left out, a rough version is derived from the HTML by stripping tags.
   */
  text?: string
}

export type SendEmailResult =
  | { ok: true }
  | { ok: false; error: string }

/**
 * Sends one email.
 *
 * This never throws. Sending mail fails for reasons outside our control —
 * Gmail rate limits, a wrong address, no network — and a failed email should
 * not take down the action that triggered it. An invitation row should still
 * be created even if the notification does not arrive, so callers get a result
 * object and decide for themselves what to tell the user.
 */
export async function sendEmail(
  options: SendEmailOptions
): Promise<SendEmailResult> {
  const { to, subject, html } = options
  const text = options.text ?? stripHtml(html)

  try {
    const transport = getTransporter()

    await transport.sendMail({
      from: `"${FROM_NAME}" <${process.env.GMAIL_USER}>`,
      to,
      subject,
      html,
      text,
    })

    return { ok: true }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown email error'

    // Logged rather than thrown so the failure is visible in the server output
    // without interrupting whatever the user was doing.
    console.error(`[email] Failed to send "${subject}" to ${to}:`, message)

    return { ok: false, error: message }
  }
}

/**
 * Wraps message content in the standard AgencyHub layout.
 *
 * Email clients ignore stylesheets and most modern CSS, so this uses inline
 * styles and a table-free single column, which is the shape that renders
 * consistently in Gmail, Outlook and Apple Mail.
 */
export function emailLayout(content: string): string {
  return `
<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1a1a1a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:8px;padding:32px;">
      <p style="margin:0 0 24px;font-size:15px;font-weight:600;letter-spacing:-0.01em;">AgencyHub</p>
      ${content}
    </div>
    <p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#8a8a8a;text-align:center;">
      Sent by AgencyHub. If you were not expecting this email, you can ignore it.
    </p>
  </body>
</html>`.trim()
}

/**
 * Builds a standard button. Email clients do not support <button>, so this is
 * an anchor styled to look like one.
 */
export function emailButton(label: string, url: string): string {
  return `
<a href="${url}"
   style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;
          padding:10px 20px;border-radius:6px;font-size:14px;font-weight:500;">
  ${label}
</a>`.trim()
}

/** Rough plain-text version of an HTML body, for the text/plain part. */
function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
