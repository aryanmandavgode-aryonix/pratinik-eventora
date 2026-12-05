'use client'

import Image from 'next/image'
import { motion } from 'framer-motion'
import { ArrowUpRight, MapPin, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useAppStore } from '@/store/app'
import { dateParts, formatPrice, formatNumber, countdownLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { EventDto } from '@/lib/types'

interface EventCardProps {
  event: EventDto
  variant?: 'default' | 'featured' | 'compact'
  className?: string
}

export function EventCard({ event, variant = 'default', className }: EventCardProps) {
  const navigate = useAppStore((s) => s.navigate)
  const badge = dateParts(event.date)
  const isFree = event.price === 0
  const soldOut = event.soldOut || event.seatsAvailable <= 0
  const cancelled = event.status === 'CANCELLED'
  const seatsLeft = event.seatsAvailable
  const lowSeats = seatsLeft > 0 && seatsLeft <= Math.max(5, Math.ceil(event.capacity * 0.15))

  const open = () => navigate('event', { slug: event.slug })

  if (variant === 'featured') {
    return (
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className={cn(
          'group relative overflow-hidden rounded-3xl border bg-card shadow-card-sm',
          className,
        )}
      >
        <button
          type="button"
          onClick={open}
          aria-label={`View details for ${event.title}`}
          className="grid h-full w-full text-left md:grid-cols-2"
        >
          <div className="relative h-60 w-full overflow-hidden md:h-full md:min-h-72">
            <Image
              src={event.coverImage}
              alt={event.title}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/35 via-transparent to-transparent" />
            <Badge className="absolute left-4 top-4 rounded-full border-none bg-white/90 px-3 py-1 text-xs font-semibold text-brand-ink shadow-card-sm backdrop-blur">
              {event.category.name}
            </Badge>
          </div>
          <div className="flex flex-col gap-4 p-6 md:justify-between md:p-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-violet">
                {countdownLabel(event.date)}
              </p>
              <h3 className="font-display text-2xl font-semibold leading-snug text-brand-ink md:text-[1.7rem]">
                {event.title}
              </h3>
              <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <MapPin className="size-4 text-brand-coral" aria-hidden />
                  {event.venue}, {event.city}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Users className="size-4 text-brand-violet" aria-hidden />
                  {soldOut ? 'Sold out' : `${formatNumber(seatsLeft)} seats remaining`}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {badge.weekday} · {badge.day} {badge.month}
                </p>
                <p className="font-display text-xl font-semibold text-brand-ink">
                  {formatPrice(event.price)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-purple px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-brand-violet">
                View details
                <ArrowUpRight className="size-4" aria-hidden />
              </span>
            </div>
          </div>
        </button>
        {cancelled && (
          <div className="absolute inset-x-0 top-0 flex justify-center">
            <span className="rounded-b-xl bg-destructive px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-white">
              Cancelled
            </span>
          </div>
        )}
      </motion.article>
    )
  }

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card-sm',
        variant === 'compact' && 'rounded-2xl',
        className,
      )}
    >
      <button
        type="button"
        onClick={open}
        aria-label={`View details for ${event.title}`}
        className={cn(
          'relative w-full overflow-hidden',
          variant === 'compact' ? 'aspect-[16/9]' : 'aspect-[16/10]',
        )}
      >
        <Image
          src={event.coverImage}
          alt={event.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/30 via-transparent to-transparent" />
        <Badge className="absolute left-3 top-3 rounded-full border-none bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-ink shadow-card-sm backdrop-blur">
          {event.category.name}
        </Badge>
        {cancelled ? (
          <span className="absolute right-3 top-3 rounded-full bg-destructive px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            Cancelled
          </span>
        ) : soldOut ? (
          <span className="absolute right-3 top-3 rounded-full bg-brand-ink px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            Sold out
          </span>
        ) : isFree ? (
          <span className="absolute right-3 top-3 rounded-full bg-brand-orange px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            Free entry
          </span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={open}
        className="flex flex-1 flex-col gap-3 p-4 text-left md:p-5"
        aria-hidden
        tabIndex={-1}
      >
        <div className="flex items-start gap-3">
          <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-secondary text-brand-purple">
            <span className="font-display text-lg font-bold leading-none">{badge.day}</span>
            <span className="text-[9px] font-bold uppercase tracking-wider">{badge.month}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-brand-ink md:text-lg">
              {event.title}
            </h3>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0 text-brand-coral" aria-hidden />
              <span className="truncate">
                {event.city} · {event.venue}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
          <span className="font-display text-lg font-semibold text-brand-ink">
            {formatPrice(event.price)}
          </span>
          <span
            className={cn(
              'text-xs font-semibold',
              cancelled
                ? 'text-destructive'
                : lowSeats
                  ? 'text-brand-coral'
                  : 'text-muted-foreground',
            )}
          >
            {cancelled
              ? 'Registration closed'
              : soldOut
                ? 'No seats left'
                : lowSeats
                  ? `Only ${formatNumber(seatsLeft)} left`
                  : `${formatNumber(seatsLeft)} seats`}
          </span>
        </div>
      </button>
    </motion.article>
  )
}
