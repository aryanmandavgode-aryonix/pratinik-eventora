'use client'

import { useState } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import {
  Ban,
  CalendarClock,
  CalendarPlus,
  Earth,
  Eye,
  Inbox,
  ListOrdered,
  Mail,
  ServerOff,
  ShieldAlert,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { EmptyState } from '@/components/shared/empty-state'
import { SectionHeading } from '@/components/shared/section-heading'
import { StatCardSkeleton, TableSkeleton } from '@/components/shared/skeletons'
import { BookingStatusBadge } from '@/components/shared/status-badge'
import { api, ApiError } from '@/lib/api-client'
import { formatDate, formatINR, formatNumber, formatPrice, initials } from '@/lib/format'
import type { AdminStats } from '@/lib/types'
import { cn } from '@/lib/utils'

const PRIMARY_BUTTON = 'rounded-full bg-brand-purple text-white hover:bg-brand-violet'

type StatTone = 'purple' | 'violet' | 'coral' | 'orange' | 'emerald'

const TONE_STYLES: Record<StatTone, string> = {
  purple: 'bg-secondary text-brand-purple',
  violet: 'bg-brand-violet/10 text-brand-violet',
  coral: 'bg-brand-coral/10 text-brand-coral',
  orange: 'bg-brand-orange/10 text-brand-orange',
  emerald: 'bg-emerald-50 text-emerald-700',
}

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string
  caption?: string
  tone?: StatTone
}

function StatCard({ icon: Icon, label, value, caption, tone = 'purple' }: StatCardProps) {
  return (
    <div className="rounded-2xl border bg-card p-5 transition-shadow hover:shadow-card-sm">
      <div className={cn('flex size-10 items-center justify-center rounded-xl', TONE_STYLES[tone])}>
        <Icon className="size-5" aria-hidden />
      </div>
      <p className="mt-4 font-display text-2xl font-semibold text-brand-ink">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      {caption && <p className="mt-1 text-xs text-muted-foreground/80">{caption}</p>}
    </div>
  )
}

function EventThumb({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false)

  if (failed || !src) {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <CalendarPlus className="size-4" aria-hidden />
      </div>
    )
  }

  if (!src.startsWith('/')) {
    return (
      <img
        src={src}
        alt={title}
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-lg object-cover"
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={title}
      width={40}
      height={40}
      className="size-10 shrink-0 rounded-lg object-cover"
      onError={() => setFailed(true)}
    />
  )
}

function AccessDenied() {
  return (
    <EmptyState
      icon={ShieldAlert}
      title="Admin access required"
      description="This area is limited to Eventora administrators. If you believe this is a mistake, contact the team."
    />
  )
}

export function OverviewTab() {
  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api<AdminStats>('/api/admin/stats'),
  })

  if (statsQuery.isPending) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Loading platform stats">
        <SectionHeading
          kicker="Overview"
          title="Platform pulse"
          description="Everything happening across Eventora right now."
        />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </div>
        <TableSkeleton rows={6} />
      </div>
    )
  }

  if (statsQuery.isError) {
    const denied = statsQuery.error instanceof ApiError && statsQuery.error.status === 403
    if (denied) return <AccessDenied />
    return (
      <EmptyState
        icon={ServerOff}
        title="Couldn't load platform stats"
        description="Something went wrong while reaching the Eventora API. Please try again."
        action={
          <Button type="button" className={PRIMARY_BUTTON} onClick={() => void statsQuery.refetch()}>
            Try again
          </Button>
        }
      />
    )
  }

  const stats = statsQuery.data

  const statCards: StatCardProps[] = [
    { icon: CalendarPlus, label: 'Total events', value: formatNumber(stats.totalEvents) },
    { icon: Earth, label: 'Upcoming events', value: formatNumber(stats.upcomingEvents), tone: 'violet' },
    {
      icon: Eye,
      label: 'Published',
      value: formatNumber(stats.publishedEvents),
      caption: `${formatNumber(stats.draftEvents)} drafts`,
      tone: 'emerald',
    },
    {
      icon: Ticket,
      label: 'Registrations',
      value: formatNumber(stats.totalRegistrations),
      caption: `${formatNumber(stats.activeRegistrations)} active`,
    },
    {
      icon: Ban,
      label: 'Cancelled registrations',
      value: formatNumber(stats.cancelledRegistrations),
      tone: 'coral',
    },
    { icon: Users, label: 'Users', value: formatNumber(stats.totalUsers) },
    {
      icon: Wallet,
      label: 'Booking value',
      value: formatINR(stats.totalBookingValue),
      caption: 'confirmed reservations',
      tone: 'orange',
    },
    { icon: Mail, label: 'Newsletter subs', value: formatNumber(stats.newsletterSubscribers), tone: 'violet' },
  ]

  return (
    <motion.div
      className="space-y-8"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <SectionHeading
        kicker="Overview"
        title="Platform pulse"
        description="Everything happening across Eventora right now."
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="rounded-3xl border-border shadow-card-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 font-display text-lg text-brand-ink">
              <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-brand-purple">
                <ListOrdered className="size-4" aria-hidden />
              </span>
              Latest registrations
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {stats.recentRegistrations.length === 0 ? (
              <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                No registrations yet — once attendees book seats, they show up here.
              </p>
            ) : (
              <ul className="max-h-96 divide-y overflow-y-auto pr-1 fancy-scroll">
                {stats.recentRegistrations.map((registration) => (
                  <li key={registration.id} className="flex items-center gap-3 py-3">
                    <Avatar className="size-9 shrink-0">
                      <AvatarFallback className="bg-secondary text-xs font-semibold text-brand-purple">
                        {initials(registration.user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-brand-ink">{registration.user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{registration.user.email}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="font-medium text-brand-ink">{registration.event.title}</span>
                        {' \u00b7 '}
                        {formatDate(registration.event.date)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <BookingStatusBadge status={registration.status} />
                      <p className="text-xs text-muted-foreground">
                        {registration.quantity} seats {'\u00b7'} {formatPrice(registration.totalPrice)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border shadow-card-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 font-display text-lg text-brand-ink">
              <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-brand-purple">
                <CalendarClock className="size-4" aria-hidden />
              </span>
              Upcoming events
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {stats.upcomingEventList.length === 0 ? (
              <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                No upcoming events — publish a dated event to see it here.
              </p>
            ) : (
              <ul className="max-h-96 divide-y overflow-y-auto pr-1 fancy-scroll">
                {stats.upcomingEventList.map((event) => {
                  const pct =
                    event.capacity > 0
                      ? Math.min(100, Math.round((event.seatsBooked / event.capacity) * 100))
                      : 0
                  return (
                    <li key={event.id} className="flex items-center gap-3 py-3">
                      <EventThumb src={event.coverImage} title={event.title} />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium text-brand-ink">{event.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {event.city} {'\u00b7'} {formatDate(event.date)}
                        </p>
                      </div>
                      <div className="flex w-24 shrink-0 flex-col items-end gap-1.5">
                        <Progress value={pct} className="h-1.5 w-24" aria-label={`Seats booked ${pct}%`} />
                        <p className="text-xs text-muted-foreground">
                          {event.seatsBooked}/{event.capacity}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-3xl border-border shadow-card-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2.5 font-display text-lg text-brand-ink">
            <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-brand-purple">
              <Inbox className="size-4" aria-hidden />
            </span>
            Recent messages
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {stats.recentMessages.length === 0 ? (
            <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
              No messages yet — when someone writes via the contact page, it lands here.
            </p>
          ) : (
            <ul className="max-h-64 divide-y overflow-y-auto pr-1 fancy-scroll">
              {stats.recentMessages.map((message) => (
                <li key={message.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-brand-ink">{message.subject}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDate(message.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {message.name} {'\u00b7'} {message.email}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{message.message}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
