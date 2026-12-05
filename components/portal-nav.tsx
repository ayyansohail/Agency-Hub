'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

/**
 * Client portal tabs (EIR-UI-02). Horizontal, no sidebar: clients see far
 * less than agency staff, so the portal stays deliberately small.
 */

const TABS = [
  { href: '/portal', label: 'Home', exact: true },
  { href: '/portal/messages', label: 'Messages', exact: false },
  { href: '/portal/profile', label: 'Profile', exact: false },
]

export function PortalNav() {
  const pathname = usePathname()

  return (
    <nav className="flex gap-1 overflow-x-auto">
      {TABS.map((tab) => {
        const isActive = tab.exact
          ? pathname === tab.href || pathname.startsWith('/portal/projects') ||
            pathname.startsWith('/portal/deliverables')
          : pathname.startsWith(tab.href)

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors',
              isActive
                ? 'border-foreground font-medium text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
