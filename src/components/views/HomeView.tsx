'use client'

import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  History,
  LayoutGrid,
  ListChecks,
  Loader2,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EventCard } from '@/components/shared/event-card'
import { SectionHeading } from '@/components/shared/section-heading'
import { EmptyState } from '@/components/shared/empty-state'
import { CategoryIcon } from '@/components/shared/category-icon'
import { EventCardSkeleton, EventGridSkeleton } from '@/components/shared/skeletons'
import { api, ApiError } from '@/lib/api-client'
import { dateParts, formatNumber, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { newsletterSchema } from '@/lib/validation'
import type { CategoryDto, EventMetaResponse, EventsResponse } from '@/lib/types'
import { useAppStore } from '@/store/app'

/* ---------------------------------- data ---------------------------------- */

interface NewsletterResponse {
  alreadySubscribed: boolean
  message: string
}

type NewsletterFormValues = z.infer<typeof newsletterSchema>

const WHY_POINTS: Array<{ number: string; title: string; icon: LucideIcon; copy: string }> = [
  {
    number: '01',
    title: 'Curated, not crowded',
    icon: ListChecks,
    copy: 'Every listing is reviewed by a real person before it goes live — no spam, no duplicates, no events that quietly never happened.',
  },
  {
    number: '02',
    title: 'Instant, confirmed bookings',
    icon: Zap,
    copy: 'A unique booking reference is generated the second you register, so your seat is locked before you even close the tab.',
  },
  {
    number: '03',
    title: 'Reservation-first',
    icon: ShieldCheck,
    copy: 'We hold seats for you instead of charging your card. No online payment is collected at all — settle with the organizer at the venue.',
  },
  {
    number: '04',
    title: 'Your events, remembered',
    icon: History,
    copy: 'Booking history, upcoming reminders and one-tap cancellations live together in a dashboard that actually makes sense.',
  },
]

const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
}

const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

/* --------------------------------- helpers -------------------------------- */

function describeError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

function QueryErrorCard({ message, onRetry, className }: { message: string; onRetry: () => void; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-start justify-between gap-4 rounded-3xl border bg-card p-6 shadow-card-sm sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-coral/10 text-brand-coral">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-display text-lg font-semibold text-brand-ink">Something went wrong</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      <Button variant="outline" className="shrink-0 rounded-full" onClick={onRetry}>
        <RotateCcw className="size-4" aria-hidden />
        Try again
      </Button>
    </div>
  )
}

function FeaturedSkeleton() {
  return (
    <div className="grid overflow-hidden rounded-3xl border bg-card shadow-card-sm md:grid-cols-2">
      <Skeleton className="h-60 w-full rounded-none md:h-full md:min-h-72" />
      <div className="flex flex-col gap-4 p-6 md:justify-between md:p-8">
        <div className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
        <div className="flex items-center justify-between border-t border-border pt-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-20" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------- view ---------------------------------- */

export function HomeView() {
  const navigate = useAppStore((s) => s.navigate)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchCity, setSearchCity] = useState('all')
  const [newsletterNote, setNewsletterNote] = useState<string | null>(null)

  const featuredQuery = useQuery({
    queryKey: ['featured-events'],
    queryFn: () => api<EventsResponse>('/api/events?featured=true&limit=3'),
  })

  const trendingQuery = useQuery({
    queryKey: ['trending-events'],
    queryFn: () => api<EventsResponse>('/api/events?sort=trending&limit=6'),
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<CategoryDto[]>('/api/categories'),
  })

  const citiesQuery = useQuery({
    queryKey: ['cities'],
    queryFn: () => api<EventMetaResponse>('/api/events/meta'),
  })

  const featuredEvents = featuredQuery.data?.events ?? []
  const trendingEvents = trendingQuery.data?.events ?? []
  const categories = categoriesQuery.data ?? []
  const cities = citiesQuery.data?.cities ?? []
  const upcomingCount = citiesQuery.data?.upcomingEvents ?? 0
  const statsReady = citiesQuery.isSuccess && categoriesQuery.isSuccess

  /**
   * The hero "next up" card mirrors the soonest featured event from the
   * database — the weekday, time, venue and city are always real records.
   */
  const heroSpotlightEvent = featuredEvents[0]
    ? {
        date: featuredEvents[0].date,
        venue: featuredEvents[0].venue,
        city: featuredEvents[0].city,
        badge: dateParts(featuredEvents[0].date),
      }
    : null

  const newsletterForm = useForm<NewsletterFormValues>({
    resolver: zodResolver(newsletterSchema),
    defaultValues: { email: '' },
  })

  const newsletterMutation = useMutation({
    mutationFn: (values: NewsletterFormValues) =>
      api<NewsletterResponse>('/api/newsletter', { method: 'POST', body: values }),
    onSuccess: (data) => {
      setNewsletterNote(data.message)
      if (data.alreadySubscribed) {
        toast.info(data.message)
      } else {
        toast.success(data.message)
      }
    },
    onError: (error) => {
      toast.error(describeError(error, 'Could not subscribe right now. Please try again.'))
    },
  })

  const onSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    navigate('events', {
      q: searchQuery.trim() || undefined,
      city: searchCity !== 'all' ? searchCity : undefined,
    })
  }

  const onNewsletterSubmit = newsletterForm.handleSubmit((values) => {
    newsletterMutation.mutate(values)
  })

  return (
    <div>
      {/* ------------------------------- HERO ------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 pt-10 pb-16 lg:grid-cols-[1.05fr_0.95fr]">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="flex flex-col items-start gap-6"
          >
            <motion.div variants={fadeUpItem}>
              <Badge
                variant="outline"
                className="rounded-full border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-brand-ink shadow-card-sm"
              >
                <span className="mr-1.5 size-1.5 rounded-full bg-brand-coral" aria-hidden />
                India&apos;s newest event discovery platform
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUpItem}
              className="font-display text-4xl font-semibold leading-[1.05] text-brand-ink sm:text-5xl lg:text-6xl"
            >
              Discover Experiences. Create <em className="italic text-brand-coral">Memories.</em>
            </motion.h1>

            <motion.p
              variants={fadeUpItem}
              className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Find extraordinary events, connect with people, and experience unforgettable moments — from
              stadium concerts to founding-team mixers.
            </motion.p>

            <motion.form
              variants={fadeUpItem}
              onSubmit={onSearchSubmit}
              noValidate
              className="w-full rounded-3xl border bg-card p-4 shadow-pop sm:p-5"
            >
              {/* The search field gets the widest share so its placeholder never clips. */}
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_auto]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="What are you looking for?"
                    aria-label="Search events"
                    className="pl-9"
                  />
                </div>
                <Select value={searchCity} onValueChange={setSearchCity}>
                  <SelectTrigger className="w-full" aria-label="Filter by city">
                    <SelectValue placeholder="City" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All cities</SelectItem>
                    {cities.map((city) => (
                      <SelectItem key={city} value={city}>
                        {city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="submit"
                  className="w-full rounded-full bg-brand-purple px-6 hover:bg-brand-violet sm:w-auto"
                >
                  Explore events
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </div>
            </motion.form>

            {/* Live platform stats straight from the database. */}
            <motion.div
              variants={fadeUpItem}
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground"
            >
              {statsReady ? (
                <>
                  <span>
                    {formatNumber(upcomingCount)} upcoming{' '}
                    {upcomingCount === 1 ? 'event' : 'events'}
                  </span>
                  <span className="size-1 rounded-full bg-brand-coral" aria-hidden />
                  <span>
                    {categories.length} {categories.length === 1 ? 'category' : 'categories'}
                  </span>
                  <span className="size-1 rounded-full bg-brand-coral" aria-hidden />
                  <span>{cities.length} cities</span>
                </>
              ) : (
                <>
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-24" />
                </>
              )}
            </motion.div>
          </motion.div>

          {/* Right: image collage */}
          <div className="relative">
            <div
              className="absolute -top-8 -right-8 hidden h-48 w-48 rounded-3xl bg-grid-violet lg:block"
              aria-hidden
            />
            <div
              className="absolute -top-6 -left-2 size-24 rounded-full border-[3px] border-brand-coral/60 sm:-top-10 sm:-left-6"
              aria-hidden
            />
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2rem] shadow-card">
              <Image
                src="/images/hero-concert.jpg"
                alt="Crowd enjoying a concert under purple stage lights"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <div
              className="pointer-events-none absolute top-24 left-8 z-10 size-3 rounded-full bg-brand-orange"
              aria-hidden
            />
            <div className="absolute -bottom-6 -left-3 aspect-square w-40 overflow-hidden rounded-2xl border-4 border-background shadow-card sm:-bottom-8 sm:w-56 lg:-left-8">
              <Image
                src="/images/hero-audience.jpg"
                alt="Festival audience bathed in warm orange light"
                fill
                sizes="(max-width: 640px) 160px, 224px"
                className="object-cover"
              />
            </div>
            {/* Next featured event pulled live from the database (no sample dates). */}
            {heroSpotlightEvent && (
              <div className="absolute -top-5 right-4 z-10 flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-card-sm sm:-top-6 sm:right-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-brand-purple">
                  <CalendarDays className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-brand-ink">
                    {heroSpotlightEvent.badge.weekday}, {heroSpotlightEvent.badge.day}{' '}
                    {heroSpotlightEvent.badge.month} ·{' '}
                    {formatTime(heroSpotlightEvent.date).toUpperCase()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {heroSpotlightEvent.venue} · {heroSpotlightEvent.city}
                  </p>
                </div>
              </div>
            )}
            <div className="absolute -bottom-5 right-3 z-10 rounded-2xl bg-brand-ink p-3 text-white shadow-card-sm sm:-bottom-6 sm:right-6">
              <p className="text-sm font-semibold">Reservation only</p>
              <p className="text-xs text-white/70">No online payment</p>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------- TRENDING TICKER -------------------------- */}
      {featuredEvents.length > 0 && (
        <div className="border-y border-border bg-card/60">
          <div className="fancy-scroll mx-auto flex max-w-7xl items-center gap-8 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8">
            <span className="shrink-0 rounded-full bg-brand-ink px-3 py-1 text-[11px] font-bold tracking-[0.18em] text-white uppercase">
              On sale now
            </span>
            {[...featuredEvents, ...featuredEvents].map((event, index) => (
              <span
                key={`${event.id}-${index}`}
                aria-hidden={index >= featuredEvents.length || undefined}
                className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground"
              >
                <Sparkles className="size-4 shrink-0 text-brand-orange" aria-hidden />
                <span className="font-medium text-brand-ink">{event.title}</span>
                <span aria-hidden>·</span>
                <span className="text-xs font-semibold tracking-[0.14em] text-brand-violet uppercase">
                  {event.city}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* --------------------------- FEATURED EVENTS -------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            kicker="Featured"
            title="Handpicked for this season"
            description="A short list our editors keep small on purpose — the events we would personally clear a Friday night for."
          />
          <Button variant="ghost" className="rounded-full" onClick={() => navigate('events')}>
            View all
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </Reveal>

        <div className="mt-10">
          {featuredQuery.isPending ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <FeaturedSkeleton />
              <div className="grid content-start gap-6">
                <EventCardSkeleton />
                <EventCardSkeleton />
              </div>
            </div>
          ) : featuredQuery.isError ? (
            <QueryErrorCard
              message={describeError(featuredQuery.error, 'We could not load featured events.')}
              onRetry={() => void featuredQuery.refetch()}
            />
          ) : featuredEvents.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No featured events yet"
              description="Our editors are still picking the season highlights. Check back shortly."
              action={
                <Button
                  className="rounded-full bg-brand-purple hover:bg-brand-violet"
                  onClick={() => navigate('events')}
                >
                  Explore all events
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {featuredEvents[0] ? (
                <EventCard event={featuredEvents[0]} variant="featured" className="h-full" />
              ) : null}
              <div className="grid content-start gap-6">
                {featuredEvents.slice(1).map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ----------------------------- CATEGORIES ----------------------------- */}
      <section
        id="categories"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      >
        <Reveal>
          <SectionHeading
            kicker="Browse"
            title="Popular categories"
            description="From stadium concerts to startup mixers — pick a lane and see what is on around you."
          />
        </Reveal>

        <div className="mt-10">
          {categoriesQuery.isPending ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="h-44 rounded-3xl" />
              ))}
            </div>
          ) : categoriesQuery.isError ? (
            <QueryErrorCard
              message={describeError(categoriesQuery.error, 'We could not load categories.')}
              onRetry={() => void categoriesQuery.refetch()}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={LayoutGrid}
              title="No categories yet"
              description="Categories will appear as soon as organizers start publishing events."
              action={
                <Button variant="outline" className="rounded-full" onClick={() => navigate('events')}>
                  Browse events
                </Button>
              }
            />
          ) : (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
            >
              {categories.map((category) => (
                <motion.div key={category.id} variants={fadeUpItem}>
                  <button
                    type="button"
                    onClick={() => navigate('events', { category: category.slug })}
                    className="group flex h-full w-full flex-col gap-3 rounded-3xl border bg-card p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="flex size-10 items-center justify-center rounded-xl"
                        style={{ backgroundColor: `${category.color}1A`, color: category.color }}
                      >
                        <CategoryIcon name={category.icon} className="size-5" />
                      </span>
                      {category.eventCount > 0 && (
                        <Badge variant="secondary" className="rounded-full">
                          {category.eventCount} live
                        </Badge>
                      )}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-brand-ink">
                        {category.name}
                      </h3>
                      {category.description ? (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {category.description}
                        </p>
                      ) : null}
                    </div>
                    <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand-purple opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      Explore
                      <ArrowUpRight className="size-4" aria-hidden />
                    </span>
                  </button>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ---------------------------- TRENDING NOW ---------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="Trending"
            title="Selling fast right now"
            description="Based on live seat bookings across cities."
          />
        </Reveal>

        <div className="mt-10">
          {trendingQuery.isPending ? (
            <EventGridSkeleton count={6} />
          ) : trendingQuery.isError ? (
            <QueryErrorCard
              message={describeError(trendingQuery.error, 'We could not load trending events.')}
              onRetry={() => void trendingQuery.refetch()}
            />
          ) : trendingEvents.length === 0 ? (
            <EmptyState
              icon={Flame}
              title="Nothing trending yet"
              description="Trends build up as bookings roll in. Check back soon to see what is heating up."
              action={
                <Button
                  className="rounded-full bg-brand-purple hover:bg-brand-violet"
                  onClick={() => navigate('events')}
                >
                  Explore all events
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              }
            />
          ) : (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {trendingEvents.map((event) => (
                <motion.div key={event.id} variants={fadeUpItem}>
                  <EventCard event={event} className="h-full" />
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ----------------------------- WHY EVENTORA ---------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="self-start lg:sticky lg:top-24">
            <Reveal>
              <SectionHeading
                kicker="Why Eventora"
                title="Built for people who love going out"
                description="We are a small Bengaluru team obsessed with the details that turn an evening plan into a lasting memory."
              />
              <div className="relative mt-8 aspect-[4/3] overflow-hidden rounded-3xl shadow-card">
                <Image
                  src="/images/about-community.jpg"
                  alt="The Eventora team planning events together"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          </div>

          <div>
            {WHY_POINTS.map((point, index) => (
              <Reveal key={point.title}>
                <div
                  className={cn(
                    'group flex gap-5 border-b border-border py-8 transition-all duration-300 hover:pl-2 sm:gap-8',
                    index === 0 && 'pt-0 sm:pt-2',
                  )}
                >
                  <span
                    className="font-display text-5xl font-semibold leading-none text-stroke-ink"
                    aria-hidden
                  >
                    {point.number}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-display text-xl font-semibold text-brand-ink sm:text-2xl">
                        {point.title}
                      </h3>
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-brand-purple">
                        <point.icon className="size-5" aria-hidden />
                      </span>
                    </div>
                    <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                      {point.copy}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------ PROMO CTA ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-brand-purple p-8 text-center text-white shadow-pop sm:p-14">
            <div className="absolute inset-0 bg-grid-violet opacity-60" aria-hidden />
            <div
              className="absolute -top-24 -left-24 size-72 rounded-full bg-brand-coral/30 blur-3xl"
              aria-hidden
            />
            <div
              className="absolute -right-20 -bottom-28 size-80 rounded-full bg-brand-orange/25 blur-3xl"
              aria-hidden
            />
            <div className="relative z-10 mx-auto max-w-2xl space-y-5">
              <h2 className="font-display text-3xl font-semibold sm:text-5xl">
                Hosting something extraordinary?
              </h2>
              <p className="text-base leading-relaxed text-white/85">
                Publish your event on Eventora, reach thousands of explorers, and manage registrations
                from one beautiful dashboard.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button
                  className="rounded-full bg-white text-brand-purple hover:bg-brand-cream"
                  onClick={() => navigate('contact')}
                >
                  List your event
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  onClick={() => navigate('events')}
                >
                  Explore events
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ------------------------------ NEWSLETTER ----------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pt-0 pb-16 sm:px-6 sm:pb-24 lg:px-8">
        <Reveal>
          <div className="grid items-center gap-8 rounded-3xl border bg-card p-8 shadow-card-sm sm:p-10 lg:grid-cols-2">
            <div className="space-y-4">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-brand-purple">
                <Mail className="size-5" aria-hidden />
              </span>
              <p className="text-xs font-bold tracking-[0.22em] text-brand-violet uppercase">
                Newsletter
              </p>
              <h3 className="font-display text-3xl font-semibold text-brand-ink">
                Never miss a good event
              </h3>
              <p className="text-base leading-relaxed text-muted-foreground">
                One thoughtful email every Friday — new drops, city picks and early-bird windows.
              </p>
            </div>

            <div>
              {newsletterNote ? (
                <div
                  className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"
                  role="status"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                    <div className="space-y-1">
                      <p className="font-semibold text-emerald-800">You are on the list</p>
                      <p className="text-sm leading-relaxed text-emerald-700">{newsletterNote}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start rounded-full text-emerald-700 hover:text-emerald-800"
                    onClick={() => setNewsletterNote(null)}
                  >
                    Use a different email
                  </Button>
                </div>
              ) : (
                <form onSubmit={onNewsletterSubmit} noValidate className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="newsletter-email">Email address</Label>
                    <Input
                      id="newsletter-email"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      aria-invalid={newsletterForm.formState.errors.email ? true : undefined}
                      {...newsletterForm.register('email')}
                    />
                    {newsletterForm.formState.errors.email ? (
                      <p className="text-xs font-medium text-destructive" role="alert">
                        {newsletterForm.formState.errors.email.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="submit"
                      disabled={newsletterMutation.isPending}
                      className="rounded-full bg-brand-purple hover:bg-brand-violet"
                    >
                      {newsletterMutation.isPending ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                      ) : (
                        <Mail className="size-4" aria-hidden />
                      )}
                      {newsletterMutation.isPending ? 'Subscribing…' : 'Subscribe'}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      One email a week. Unsubscribe anytime.
                    </p>
                  </div>
                </form>
              )}
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
