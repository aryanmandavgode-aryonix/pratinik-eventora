'use client'

import { RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Root error boundary (catches failures thrown by the root layout itself).
 * It must render its own <html>/<body> because the shared layout is not used.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1.25rem',
          background: '#FFF9F3',
          color: '#19152A',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          padding: '1.5rem',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: 'rgba(220, 38, 38, 0.1)',
            color: '#DC2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TriangleAlert size={28} aria-hidden />
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>Application error.</h1>
        <p style={{ margin: 0, maxWidth: 420, fontSize: 14, lineHeight: 1.6, opacity: 0.7 }}>
          EVENTORA could not load. Please try again — if the problem persists, contact the team.
        </p>
        {error.digest ? (
          <p style={{ margin: 0, fontSize: 12, opacity: 0.5 }}>Error reference: {error.digest}</p>
        ) : null}
        <button
          onClick={reset}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            height: 44,
            paddingInline: 24,
            borderRadius: 9999,
            border: 'none',
            background: '#5425C7',
            color: '#fff',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={16} aria-hidden />
          Try again
        </button>
      </body>
    </html>
  )
}
