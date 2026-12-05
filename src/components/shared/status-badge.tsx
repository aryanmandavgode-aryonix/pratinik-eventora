'use client'

import { cn } from '@/lib/utils'
import type { BookingStatus, EventStatus } from '@/lib/types'

const BOOKING_STYLES: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-600 ring-rose-200',
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
}

const BOOKING_LABELS: Record<BookingStatus, string> = {
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  PENDING: 'Pending',
}

const EVENT_STYLES: Record<EventStatus, string> = {
  PUBLISHED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  DRAFT: 'bg-amber-50 text-amber-700 ring-amber-200',
  CANCELLED: 'bg-rose-50 text-rose-600 ring-rose-200',
  ARCHIVED: 'bg-stone-100 text-stone-600 ring-stone-200',
}

const EVENT_LABELS: Record<EventStatus, string> = {
  PUBLISHED: 'Published',
  DRAFT: 'Draft',
  CANCELLED: 'Cancelled',
  ARCHIVED: 'Archived',
}

export function BookingStatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        BOOKING_STYLES[status],
        className,
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          status === 'CONFIRMED' ? 'bg-emerald-500' : status === 'CANCELLED' ? 'bg-rose-500' : 'bg-amber-500',
        )}
        aria-hidden
      />
      {BOOKING_LABELS[status]}
    </span>
  )
}

export function EventStatusBadge({ status, className }: { status: EventStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        EVENT_STYLES[status],
        className,
      )}
    >
      {EVENT_LABELS[status]}
    </span>
  )
}

export function RegistrationStateBadge({
  open,
  soldOut,
  expired,
  className,
}: {
  open: boolean
  soldOut?: boolean
  expired?: boolean
  className?: string
}) {
  const label = expired
    ? 'Ended'
    : soldOut
      ? 'Sold out'
      : open
        ? 'Registration open'
        : 'Registration closed'
  const style = expired
    ? 'bg-stone-100 text-stone-600 ring-stone-200'
    : soldOut
      ? 'bg-brand-ink/5 text-brand-ink ring-brand-ink/15'
      : open
        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
        : 'bg-amber-50 text-amber-700 ring-amber-200'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        style,
        className,
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          open && !expired ? 'animate-pulse bg-emerald-500' : 'bg-current opacity-60',
        )}
        aria-hidden
      />
      {label}
    </span>
  )
}
