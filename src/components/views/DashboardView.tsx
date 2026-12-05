'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  History,
  Info,
  LockKeyhole,
  ServerOff,
  Ticket,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { BookingStatusBadge } from '@/components/shared/status-badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, ApiError } from '@/lib/api-client'
import { formatDate, formatDateTime, formatPrice, initials, isUpcoming } from '@/lib/format'
import type { BookingDto } from '@/lib/types'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'

const PRIMARY_BUTTON = 'rounded-full bg-brand-purple text-white hover:bg-brand-violet'

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

function eventTimestamp(booking: BookingDto): number {
  return new Date(booking.event.date).getTime()
}

function cancellationTimestamp(booking: BookingDto): number {
  return new Date(booking.cancelledAt ?? booking.createdAt).getTime()
}

function BookingCover({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false)

  if (failed || !src) {
    return (
      <div className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <CalendarDays className="size-6" aria-hidden />
      </div>
    )
  }

  // Remote covers cannot go through the Next image optimizer without host config.
  if (!src.startsWith('/')) {
    return (
      <img
        src={src}
        alt={title}
        width={80}
        height={80}
        className="size-20 shrink-0 rounded-xl object-cover"
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={title}
      width={80}
      height={80}
      className="size-20 shrink-0 rounded-xl object-cover"
      onError={() => setFailed(true)}
    />
  )
}

function StatChip({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-1 truncate font-display text-xl font-semibold text-brand-ink">{value}</p>
    </div>
  )
}

interface BookingRowProps {
  booking: BookingDto
  cancellable: boolean
  attended?: boolean
  onCancel?: (booking: BookingDto) => void
}

function BookingRow({ booking, cancellable, attended = false, onCancel }: BookingRowProps) {
  const navigate = useAppStore((s) => s.navigate)

  return (
    <article className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center">
      <BookingCover src={booking.event.coverImage} title={booking.event.title} />
      <div className="min-w-0 flex-1 space-y-2">
        <button
          type="button"
          onClick={() => navigate('event', { slug: booking.event.slug })}
          className="text-left font-medium text-brand-ink underline-offset-4 transition-colors hover:text-brand-purple hover:underline"
        >
          {booking.event.title}
        </button>
        <p className="text-sm text-muted-foreground">
          {formatDateTime(booking.event.date)} &middot; {booking.event.city}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <BookingStatusBadge status={booking.status} />
          <Badge variant="secondary" className="rounded-full px-2 py-0 text-[10px] uppercase tracking-wide">
            {booking.event.category.name}
          </Badge>
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
            Ref {booking.reference}
          </span>
          <span className="text-xs text-muted-foreground">
            {booking.quantity} {booking.quantity === 1 ? 'seat' : 'seats'}
          </span>
          <span className="text-sm font-semibold text-brand-ink">{formatPrice(booking.totalPrice)}</span>
          {attended ? (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              Attended
            </span>
          ) : null}
        </div>
      </div>
      {cancellable ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onCancel?.(booking)}
          className="shrink-0 self-start rounded-full border-destructive/40 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive sm:self-center"
        >
          Cancel
        </Button>
      ) : null}
    </article>
  )
}

function BookingRowsSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center">
          <Skeleton className="size-20 rounded-xl" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function DashboardLoadingState() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10" aria-busy="true" aria-label="Loading dashboard">
      <div className="rounded-3xl border bg-card p-6 shadow-card-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-3 w-44" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        </div>
      </div>
      <Skeleton className="h-11 w-80 rounded-2xl" />
      <BookingRowsSkeleton />
    </div>
  )
}

function SignInPrompt() {
  const navigate = useAppStore((s) => s.navigate)
  const setPendingRoute = useAppStore((s) => s.setPendingRoute)

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:py-20">
      <EmptyState
        icon={LockKeyhole}
        title="Sign in to view your bookings"
        description="Your reservations, upcoming events and history live here."
        action={
          <Button
            type="button"
            onClick={() => {
              setPendingRoute({ name: 'dashboard', params: {} })
              navigate('login')
            }}
            className={PRIMARY_BUTTON}
          >
            Log in
          </Button>
        }
      />
    </div>
  )
}

export function DashboardView() {
  const navigate = useAppStore((s) => s.navigate)
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null)

  const bookingsQuery = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      const data = await api<{ bookings: BookingDto[] }>('/api/bookings/mine')
      return data.bookings
    },
    enabled: status === 'authenticated',
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api<{ booking: BookingDto }>(`/api/bookings/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      setCancelTarget(null)
      toast.success('Booking cancelled. Seats released.')
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Could not cancel the booking. Please try again.')
    },
  })

  const bookings = bookingsQuery.data ?? []

  const confirmed = useMemo(() => bookings.filter((b) => b.status === 'CONFIRMED'), [bookings])
  const upcoming = useMemo(
    () => confirmed.filter((b) => isUpcoming(b.event.date)).sort((a, b) => eventTimestamp(a) - eventTimestamp(b)),
    [confirmed],
  )
  const past = useMemo(
    () => confirmed.filter((b) => !isUpcoming(b.event.date)).sort((a, b) => eventTimestamp(b) - eventTimestamp(a)),
    [confirmed],
  )
  const cancelled = useMemo(
    () => bookings.filter((b) => b.status === 'CANCELLED').sort((a, b) => cancellationTimestamp(b) - cancellationTimestamp(a)),
    [bookings],
  )
  const totalSpend = useMemo(() => confirmed.reduce((sum, b) => sum + b.totalPrice, 0), [confirmed])

  if (status === 'loading') {
    return <DashboardLoadingState />
  }

  if (status === 'unauthenticated' || !user) {
    return <SignInPrompt />
  }

  if (bookingsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10">
        <EmptyState
          icon={ServerOff}
          title="Couldn't load your bookings"
          description="Something went wrong while fetching your reservations. Please try again."
          action={
            <Button type="button" onClick={() => void bookingsQuery.refetch()} className={PRIMARY_BUTTON}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10">
      <section className="rounded-3xl border bg-card p-6 shadow-card-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              <AvatarFallback className="bg-brand-purple font-display text-lg font-semibold text-white">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1">
              <h1 className="font-display text-2xl font-semibold text-brand-ink sm:text-3xl">
                Good {greeting}, {firstNameOf(user.name)}.
              </h1>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {user.role === 'ADMIN' ? (
                  <Badge className="rounded-full border-transparent bg-brand-violet text-white">Admin</Badge>
                ) : (
                  <Badge variant="secondary" className="rounded-full">
                    Member
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">Member since {formatDate(user.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-auto sm:grid-cols-4 sm:flex-1">
            <StatChip icon={CalendarCheck} label="Upcoming" value={String(upcoming.length)} />
            <StatChip icon={Ticket} label="Bookings" value={String(bookings.length)} />
            <StatChip icon={Ban} label="Cancelled" value={String(cancelled.length)} />
            <StatChip icon={Wallet} label="Total spend" value={formatPrice(totalSpend)} />
          </div>
        </div>
      </section>

      {bookingsQuery.isPending ? (
        <BookingRowsSkeleton />
      ) : (
        <Tabs defaultValue="upcoming">
          <TabsList className="h-auto w-full flex-wrap rounded-2xl p-1.5">
            <TabsTrigger value="upcoming" className="flex-1 rounded-xl px-4 py-2">
              Upcoming ({upcoming.length})
            </TabsTrigger>
            <TabsTrigger value="past" className="flex-1 rounded-xl px-4 py-2">
              Past ({past.length})
            </TabsTrigger>
            <TabsTrigger value="cancelled" className="flex-1 rounded-xl px-4 py-2">
              Cancelled ({cancelled.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-5">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={Ticket}
                title="No upcoming events"
                description="Time to fix that."
                action={
                  <Button type="button" onClick={() => navigate('events')} className={PRIMARY_BUTTON}>
                    Explore events
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {upcoming.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    booking={booking}
                    cancellable
                    onCancel={setCancelTarget}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="past" className="mt-5">
            {past.length === 0 ? (
              <EmptyState
                icon={History}
                title="No past events yet"
                description="Events you have attended will appear here."
              />
            ) : (
              <div className="space-y-3">
                {past.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} cancellable={false} attended />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="cancelled" className="mt-5">
            {cancelled.length === 0 ? (
              <EmptyState
                icon={Ban}
                title="Nothing cancelled"
                description="Great — your plans are intact."
              />
            ) : (
              <div className="space-y-3">
                {cancelled.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} cancellable={false} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <div className="flex gap-3 rounded-2xl border border-brand-orange/30 bg-accent p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden />
        <p className="text-sm leading-relaxed text-accent-foreground">
          Registrations on Eventora are reservations. No payment is collected online &mdash; settle directly
          with the organizer at the venue.
        </p>
      </div>

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        title="Cancel this booking?"
        description={`Your ${cancelTarget?.quantity ?? 0} ${
          (cancelTarget?.quantity ?? 0) === 1 ? 'seat' : 'seats'
        } for ${cancelTarget?.event.title ?? 'this event'} will be released immediately. This cannot be undone.`}
        confirmLabel="Cancel booking"
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id)
        }}
      />
    </div>
  )
}
