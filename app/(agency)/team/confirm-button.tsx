'use client'

import { Button } from '@/components/ui/button'

/**
 * A submit button that asks "are you sure?" first.
 * If the person clicks Cancel, the form is not submitted.
 */
export function ConfirmButton({
  message,
  children,
}: {
  message: string
  children: React.ReactNode
}) {
  return (
    <Button
      type="submit"
      size="sm"
      variant="outline"
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault()
      }}
    >
      {children}
    </Button>
  )
}
