import type { Metadata } from 'next'
import './globals.css'

// The font is the system sans stack set in globals.css (--font-sans), so
// no web font is downloaded here.

export const metadata: Metadata = {
  title: 'AgencyHub',
  description: 'One workspace for your agency and your clients',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}
