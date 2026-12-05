'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PaginationProps {
  page: number
  totalPages: number
  onChange: (page: number) => void
  className?: string
  disabled?: boolean
}

function pageWindow(page: number, totalPages: number): number[] {
  const windowSize = 5
  let start = Math.max(1, page - Math.floor(windowSize / 2))
  const end = Math.min(totalPages, start + windowSize - 1)
  if (end - start + 1 < windowSize) {
    start = Math.max(1, end - windowSize + 1)
  }
  const pages: number[] = []
  for (let p = start; p <= end; p++) pages.push(p)
  return pages
}

export function Pagination({ page, totalPages, onChange, className, disabled }: PaginationProps) {
  if (totalPages <= 1) return null
  const pages = pageWindow(page, totalPages)

  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-center gap-1.5', className)}>
      <Button
        variant="outline"
        size="icon"
        aria-label="Previous page"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
        className="rounded-full"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </Button>
      {pages[0] > 1 && (
        <>
          <Button
            variant="outline"
            size="icon"
            className="hidden rounded-full sm:inline-flex"
            onClick={() => onChange(1)}
            disabled={disabled}
          >
            1
          </Button>
          {pages[0] > 2 && <span className="px-1 text-sm text-muted-foreground">…</span>}
        </>
      )}
      {pages.map((p) => (
        <Button
          key={p}
          variant={p === page ? 'default' : 'outline'}
          size="icon"
          aria-label={`Page ${p}`}
          aria-current={p === page ? 'page' : undefined}
          disabled={disabled}
          onClick={() => onChange(p)}
          className={cn('hidden rounded-full text-sm sm:inline-flex', p === page && 'inline-flex')}
        >
          {p}
        </Button>
      ))}
      {pages[pages.length - 1] < totalPages && (
        <>
          {pages[pages.length - 1] < totalPages - 1 && (
            <span className="px-1 text-sm text-muted-foreground">…</span>
          )}
          <Button
            variant="outline"
            size="icon"
            className="hidden rounded-full sm:inline-flex"
            onClick={() => onChange(totalPages)}
            disabled={disabled}
          >
            {totalPages}
          </Button>
        </>
      )}
      <Button
        variant="outline"
        size="icon"
        aria-label="Next page"
        disabled={disabled || page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="rounded-full"
      >
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </nav>
  )
}
