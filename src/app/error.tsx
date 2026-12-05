'use client'

import { useEffect } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Route-level error boundary. Rendered only when an unexpected runtime error
 * escapes a view — normal operation and the approved EVENTORA design are
 * unaffected.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Surface the failure for observability without leaking details to users.
    console.error('[eventora] unhandled route error:', error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-7" aria-hidden />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-brand-ink">
          Something went wrong.
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          An unexpected error interrupted this page. Your data is safe — please try again.
        </p>
        {error.digest ? (
          <p className="text-xs text-muted-foreground/80">Error reference: {error.digest}</p>
        ) : null}
      </div>
      <Button
        onClick={reset}
        className="h-11 rounded-full bg-brand-purple px-6 text-white hover:bg-brand-violet"
      >
        <RotateCcw className="size-4" aria-hidden />
        Try again
      </Button>
    </div>
  )
}
