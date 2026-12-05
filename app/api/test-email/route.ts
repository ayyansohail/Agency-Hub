import { NextResponse } from 'next/server'
import { sendEmail, emailLayout, emailButton } from '@/lib/email'

/**
 * Development-only check that email delivery works.
 *
 * Visit http://localhost:3000/api/test-email?to=you@example.com
 *
 * This route returns 404 outside development, so it is harmless if it reaches
 * the deployed site. It exists to prove the Gmail credentials are correct
 * before anything is built on top of them.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse('Not found', { status: 404 })
  }

  const to = new URL(request.url).searchParams.get('to')

  if (!to) {
    return NextResponse.json(
      { error: 'Add ?to=your@email.com to the address bar' },
      { status: 400 }
    )
  }

  const result = await sendEmail({
    to,
    subject: 'AgencyHub email test',
    html: emailLayout(`
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
        If you are reading this, Gmail SMTP is working and AgencyHub can send
        email. Invitations will arrive the same way.
      </p>
      ${emailButton('Open AgencyHub', 'http://localhost:3000')}
    `),
  })

  if (!result.ok) {
    return NextResponse.json({ sent: false, error: result.error }, { status: 500 })
  }

  return NextResponse.json({ sent: true, to })
}
