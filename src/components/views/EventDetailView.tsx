'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Info,
  Loader2,
  MapPin,
  MapPinned,
  Minus,
  Plus,
  ServerOff,
  ShieldCheck,
  Timer,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { EventCard } from '@/components/shared/event-card'
import { EmptyState } from '@/components/shared/empty-state'
import { SectionHeading } from '@/components/shared/section-heading'
import { RegistrationStateBadge } from '@/components/shared/status-badge'
import { api, ApiError } from '@/lib/api-client'
import {
  countdownLabel,
  formatDateTime,
  formatNumber,
  formatPrice,
  formatTime,
  initials,
  isUpcoming,
} from '@/lib/format'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import type { BookingDto, BookingResponse, EventDto } from '@/lib/types'

interface EventDetailResponse {
  event: EventDto
  related: EventDto[]
}

const MAX_TICKETS_PER_BOOKING = 8

function DetailSkeleton() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-9 w-32 rounded-full" />
      <Skeleton className="aspect-[21/9] w-full rounded-[2rem]" />
      <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Skeleton className="h-8 w-3/5" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/6" />
            <Skeleton className="h-4 w-3/6" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-7 w-20 rounded-full" />
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-16 rounded-full" />
          </div>
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-[480px] rounded-3xl" />
      </div>
    </div>
  )
}

function BookingSummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'text-right',
          strong
            ? 'font-display text-base font-semibold text-brand-ink'
            : 'font-medium text-brand-ink',
        )}
      >
        {value}
      </dd>
    </div>
  )
}

export function EventDetailView({ slug }: { slug: string }) {
  const navigate = useAppStore((s) => s.navigate)
  const setPendingRoute = useAppStore((s) => s.setPendingRoute)
  const user = useAuthStore((s) => s.user)
  const authStatus = useAuthStore((s) => s.status)
  const queryClient = useQueryClient()

  const [rawQuantity, setQuantity] = useState(1)
  const [confirmedBooking, setConfirmedBooking] = useState<BookingDto | null>(null)

  const detailQuery = useQuery({
    queryKey: ['event', slug],
    queryFn: () => api<EventDetailResponse>(`/api/events/${encodeURIComponent(slug)}`),
    enabled: slug.length > 0,
  })

  const event = detailQuery.data?.event
  const related = detailQuery.data?.related ?? []

  const maxQuantity = event
    ? Math.max(1, Math.min(MAX_TICKETS_PER_BOOKING, event.seatsAvailable))
    : 1

  // Derived clamp: keeps the stepper within available seats after refetches.
  // (The shell remounts this view per slug, so no slug-change reset is needed.)
  const quantity = Math.min(rawQuantity, maxQuantity)

  const changeQuantity = (updater: (current: number) => number) => {
    setQuantity((current) => updater(Math.min(current, maxQuantity)))
  }

  const bookMutation = useMutation({
    mutationFn: (tickets: number) =>
      api<BookingResponse>(`/api/events/${encodeURIComponent(slug)}/book`, {
        method: 'POST',
        body: { quantity: tickets },
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['event', slug] })
      void queryClient.invalidateQueries({ queryKey: ['events'] })
      setQuantity(1)
      setConfirmedBooking(data.booking)
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Could not complete your reservation. Please try again.',
      )
    },
  })

  if (slug.length === 0 || (detailQuery.isError && detailQuery.error instanceof ApiError && detailQuery.error.status === 404)) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <EmptyState
          icon={MapPinned}
          title="Event not found"
          description="It may have been unpublished or the link is wrong."
          action={
            <Button
              className="rounded-full bg-brand-purple hover:bg-brand-violet"
              onClick={() => navigate('events')}
            >
              Browse events
            </Button>
          }
        />
      </section>
    )
  }

  if (detailQuery.isError) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <EmptyState
          icon={ServerOff}
          title="Couldn’t load this event"
          description="Something went wrong while fetching the event details. Please try again."
          action={
            <Button
              className="rounded-full bg-brand-purple hover:bg-brand-violet"
              onClick={() => void detailQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      </section>
    )
  }

  if (detailQuery.isPending || !detailQuery.data) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <DetailSkeleton />
      </div>
    )
  }

  const { event: detail } = detailQuery.data
  const expired = !isUpcoming(detail.date)
  const cancelled = detail.status === 'CANCELLED'
  const canReserve = !cancelled && !expired && !detail.soldOut && detail.registrationOpen
  const seatsPercent =
    detail.capacity > 0
      ? Math.min(100, Math.round((detail.seatsBooked / detail.capacity) * 100))
      : 0
  const ctaDisabled = authStatus === 'loading' || bookMutation.isPending || !canReserve

  const handleReserve = () => {
    if (!canReserve) return
    if (authStatus === 'loading') return
    if (!user) {
      setPendingRoute({ name: 'event', params: { slug } })
      toast.info('Please log in to reserve your seats.')
      navigate('login')
      return
    }
    bookMutation.mutate(quantity)
  }

  const ctaLabel =
    cancelled
      ? 'Event cancelled'
      : expired
        ? 'Event has ended'
        : detail.soldOut
          ? 'Sold out'
          : !detail.registrationOpen
            ? 'Registration closed'
            : `Reserve ${quantity} ${quantity === 1 ? 'seat' : 'seats'}`

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 rounded-full text-muted-foreground"
        onClick={() => navigate('events')}
      >
        <ArrowLeft className="size-4" aria-hidden />
        All events
      </Button>

      <header className="mt-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge
            className="rounded-full border-none"
            style={{ backgroundColor: `${detail.category.color}1F`, color: detail.category.color }}
          >
            {detail.category.name}
          </Badge>
          <RegistrationStateBadge
            open={detail.registrationOpen}
            soldOut={detail.soldOut}
            expired={expired}
          />
          {cancelled && (
            <span className="inline-flex items-center rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive ring-1 ring-inset ring-destructive/20">
              Cancelled
            </span>
          )}
        </div>
        <h1 className="font-display text-3xl font-semibold leading-tight text-brand-ink sm:text-5xl">
          {detail.title}
        </h1>
        <div className="flex flex-col gap-2.5 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-brand-violet" aria-hidden />
            <span>
              {formatDateTime(detail.date)}
              {detail.endTime ? ` – ${formatTime(detail.endTime)}` : ''}
            </span>
          </span>
          <span className="inline-flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-brand-coral" aria-hidden />
            <span>
              {detail.venue}, {detail.city}
            </span>
          </span>
          <span className="inline-flex items-center gap-2">
            <UserRound className="size-4 shrink-0 text-brand-orange" aria-hidden />
            <span>Organized by {detail.organizer}</span>
          </span>
        </div>
      </header>

      <div className="relative mt-8 aspect-[21/9] w-full overflow-hidden rounded-[2rem] shadow-card">
        <Image
          src={detail.coverImage}
          alt={detail.title}
          fill
          priority
          sizes="(min-width: 1280px) 1216px, 100vw"
          className="object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-brand-ink/30 via-transparent to-transparent"
          aria-hidden
        />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="space-y-8"
        >
          <section aria-label="About this event">
            <h2 className="font-display text-2xl font-semibold text-brand-ink">
              About this event
            </h2>
            <p className="mt-4 whitespace-pre-line leading-relaxed text-foreground/85">
              {detail.description}
            </p>
          </section>

          {detail.tags.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Event tags">
              {detail.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="rounded-full px-3 py-1 text-xs font-medium"
                >
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex gap-3 rounded-2xl bg-muted p-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-brand-purple shadow-card-sm">
              <Building2 className="size-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-violet">
                Venue
              </p>
              <p className="text-sm font-semibold text-brand-ink">
                {detail.venue}, {detail.city}
              </p>
              <p className="text-sm text-muted-foreground">
                Doors open 30 minutes before start.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 shadow-card-sm">
            <Avatar className="size-11">
              <AvatarFallback className="bg-secondary text-sm font-bold text-brand-purple">
                {initials(detail.organizer)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-brand-ink">{detail.organizer}</p>
              <p className="text-xs text-muted-foreground">Event organizer</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => navigate('contact')}
            >
              Contact organizer
            </Button>
          </div>

          <div className="flex gap-3 rounded-2xl border border-brand-orange/30 bg-accent p-4">
            <Info className="mt-0.5 size-5 shrink-0 text-brand-orange" aria-hidden />
            <p className="text-sm leading-relaxed text-foreground/85">
              Registration on Eventora is a reservation. You are not charged online — pay the
              organizer at the venue (or nothing, for free events).
            </p>
          </div>
        </motion.div>

        <aside className="h-fit lg:sticky lg:top-24" aria-label="Booking">
          <div className="space-y-5 rounded-3xl border bg-card p-6 shadow-card-sm">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-display text-3xl font-semibold text-brand-ink">
                {formatPrice(detail.price)}
              </p>
              {detail.price > 0 && (
                <p className="text-sm text-muted-foreground">per person</p>
              )}
            </div>

            <div className="space-y-2">
              <Progress
                value={seatsPercent}
                aria-label={`${seatsPercent}% of seats booked`}
              />
              <p className="text-xs font-medium text-muted-foreground">
                {formatNumber(detail.seatsAvailable)} of {formatNumber(detail.capacity)} seats
                left
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-brand-purple">
                <Timer className="size-3.5" aria-hidden />
                {countdownLabel(detail.date)}
              </span>
            </div>

            <div className="space-y-2 border-t border-border pt-5">
              <p className="text-sm font-semibold text-brand-ink">Tickets</p>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  aria-label="Decrease ticket quantity"
                  disabled={quantity <= 1 || !canReserve}
                  onClick={() => changeQuantity((current) => Math.max(1, current - 1))}
                >
                  <Minus className="size-4" aria-hidden />
                </Button>
                <span
                  className="w-8 text-center font-display text-xl font-semibold text-brand-ink"
                  aria-live="polite"
                >
                  {quantity}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  aria-label="Increase ticket quantity"
                  disabled={quantity >= maxQuantity || !canReserve}
                  onClick={() => changeQuantity((current) => Math.min(maxQuantity, current + 1))}
                >
                  <Plus className="size-4" aria-hidden />
                </Button>
                {canReserve && (
                  <p className="ml-auto text-xs text-muted-foreground">
                    Max {maxQuantity} per booking
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-5">
              <span className="text-sm text-muted-foreground">
                {quantity} × {formatPrice(detail.price)}
              </span>
              <span className="font-display text-xl font-semibold text-brand-ink">
                {formatPrice(detail.price * quantity)}
              </span>
            </div>

            <Button
              className="h-12 w-full rounded-full bg-brand-purple text-base font-semibold hover:bg-brand-violet"
              disabled={ctaDisabled}
              onClick={handleReserve}
            >
              {(authStatus === 'loading' || bookMutation.isPending) && (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              )}
              {bookMutation.isPending ? 'Reserving…' : authStatus === 'loading' ? 'Loading…' : ctaLabel}
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 shrink-0 text-emerald-500" aria-hidden />
              Seats released instantly if you cancel from your dashboard.
            </p>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-label="Related events">
          <SectionHeading kicker="More like this" title="You may also enjoy" />
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((relatedEvent, index) => (
              <motion.div
                key={relatedEvent.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: (index % 3) * 0.06, ease: 'easeOut' }}
              >
                <EventCard event={relatedEvent} />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      <Dialog
        open={confirmedBooking !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmedBooking(null)
        }}
      >
        <DialogContent className="max-w-md rounded-3xl border-border">
          {confirmedBooking && (
            <div className="flex flex-col items-center gap-4 text-center">
              <CheckCircle2 className="size-12 text-emerald-500" aria-hidden />
              <DialogTitle className="font-display text-2xl font-semibold text-brand-ink">
                You’re going!
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Your seats are reserved. Keep this reference handy at the venue.
              </DialogDescription>
              <p className="rounded-xl bg-secondary px-5 py-2.5 font-mono text-lg font-bold tracking-wider text-brand-purple">
                {confirmedBooking.reference}
              </p>
              <dl className="w-full space-y-2.5 rounded-2xl bg-muted/70 p-4 text-left text-sm">
                <BookingSummaryRow label="Event" value={confirmedBooking.event.title} />
                <BookingSummaryRow
                  label="When"
                  value={
                    formatDateTime(confirmedBooking.event.date) +
                    (confirmedBooking.event.endTime
                      ? ` – ${formatTime(confirmedBooking.event.endTime)}`
                      : '')
                  }
                />
                <BookingSummaryRow
                  label="Where"
                  value={`${confirmedBooking.event.venue}, ${confirmedBooking.event.city}`}
                />
                <BookingSummaryRow
                  label="Tickets"
                  value={`${confirmedBooking.quantity} ${confirmedBooking.quantity === 1 ? 'seat' : 'seats'}`}
                />
                <BookingSummaryRow
                  label="Total"
                  value={formatPrice(confirmedBooking.totalPrice)}
                  strong
                />
              </dl>
              <p className="text-xs text-muted-foreground">
                This is a reservation — no payment was collected.
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row">
                <Button
                  className="h-11 flex-1 rounded-full bg-brand-purple hover:bg-brand-violet"
                  onClick={() => {
                    setConfirmedBooking(null)
                    navigate('dashboard')
                  }}
                >
                  View my bookings
                </Button>
                <Button
                  variant="outline"
                  className="h-11 flex-1 rounded-full"
                  onClick={() => {
                    setConfirmedBooking(null)
                    navigate('events')
                  }}
                >
                  Keep exploring
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
