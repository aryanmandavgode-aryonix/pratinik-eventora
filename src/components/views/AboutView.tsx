'use client'

import type { ReactNode } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarCheck,
  CalendarDays,
  Compass,
  HeartHandshake,
  IndianRupee,
  ListChecks,
  MapPin,
  Sparkles,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SectionHeading } from '@/components/shared/section-heading'
import { api } from '@/lib/api-client'
import { formatNumber } from '@/lib/format'
import { useAppStore } from '@/store/app'
import type { CategoryDto, EventMetaResponse } from '@/lib/types'

/* ---------------------------------- data ---------------------------------- */

interface Stat {
  icon: LucideIcon
  value: string
  label: string
}

interface Value {
  icon: LucideIcon
  title: string
  copy: string
}

interface Step {
  icon: LucideIcon
  number: string
  title: string
  copy: string
}

/**
 * Fallback values shown only while the live queries are loading; the rendered
 * band always resolves to real database records (see LiveStatsBand below).
 */
const STATS_PLACEHOLDER: Stat[] = [
  { icon: Users, value: '—', label: 'Seats booked' },
  { icon: CalendarDays, value: '—', label: 'Events hosted' },
  { icon: Sparkles, value: '—', label: 'Categories' },
  { icon: MapPin, value: '—', label: 'Cities' },
]

const VALUES: Value[] = [
  {
    icon: ListChecks,
    title: 'Curation first',
    copy: 'Every event is reviewed by a human before it goes live. If we would not go ourselves, we do not list it.',
  },
  {
    icon: IndianRupee,
    title: 'Transparent pricing',
    copy: 'The price on the card is the price the organizer set. No hidden fees, no surprise checkout math.',
  },
  {
    icon: HeartHandshake,
    title: 'Community over clicks',
    copy: 'We measure success by plans that actually happen and people who actually show up — not by how long anyone scrolls.',
  },
  {
    icon: Sparkles,
    title: 'Craft in every detail',
    copy: 'From cover images to confirmation emails, the small things get the same care as the big ones.',
  },
]

const STEPS: Step[] = [
  {
    icon: Compass,
    number: '01',
    title: 'Explore',
    copy: 'Browse curated events across categories and cities, filtered by date, price and mood.',
  },
  {
    icon: Ticket,
    number: '02',
    title: 'Reserve',
    copy: 'Pick your seats and register in under a minute. A booking reference is generated instantly.',
  },
  {
    icon: CalendarCheck,
    number: '03',
    title: 'Show up',
    copy: 'Carry your reference to the venue, pay the organizer there when there is a fee, and enjoy the night.',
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

export function AboutView() {
  const navigate = useAppStore((s) => s.navigate)

  // Live platform stats straight from the database (same source as the admin console).
  const metaQuery = useQuery({
    queryKey: ['events', 'meta'],
    queryFn: () => api<EventMetaResponse>('/api/events/meta'),
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<CategoryDto[]>('/api/categories'),
  })

  const stats: Stat[] = metaQuery.isSuccess
    ? [
        {
          icon: Users,
          value: formatNumber(metaQuery.data.totalSeatsBooked),
          label: 'Seats booked',
        },
        {
          icon: CalendarDays,
          value: formatNumber(metaQuery.data.publishedEvents),
          label: 'Events hosted',
        },
        {
          icon: Sparkles,
          value: categoriesQuery.isSuccess ? formatNumber(categoriesQuery.data.length) : '—',
          label: 'Categories',
        },
        {
          icon: MapPin,
          value: formatNumber(metaQuery.data.cities.length),
          label: 'Cities',
        },
      ]
    : STATS_PLACEHOLDER

  return (
    <div>
      {/* -------------------------------- HERO -------------------------------- */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <div className="pointer-events-none absolute -top-4 -right-4 hidden h-36 w-36 rounded-3xl bg-dots-warm sm:block" aria-hidden />
        <Reveal className="relative max-w-3xl space-y-5">
          <p className="text-xs font-bold tracking-[0.22em] text-brand-violet uppercase">
            About Eventora
          </p>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] text-brand-ink sm:text-5xl lg:text-6xl">
            We make cities <em className="italic text-brand-coral">more alive.</em>
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Eventora is a homegrown discovery platform for concerts, meetups, festivals and everything in
            between — built so that deciding what to do is as enjoyable as doing it.
          </p>
        </Reveal>
        <Reveal className="relative mt-10">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[2.5rem] shadow-card sm:aspect-[21/9]">
            <Image
              src="/images/about-community.jpg"
              alt="The Eventora community collaborating at a live event"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>
        </Reveal>
      </section>

      {/* -------------------------- LIVE STATS BAND ---------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <Reveal>
          <div
            className="grid grid-cols-2 gap-6 rounded-3xl bg-brand-ink p-8 text-white sm:grid-cols-4 sm:p-10"
            aria-busy={metaQuery.isPending || categoriesQuery.isPending}
          >
            {stats.map((stat) => (
              <div key={stat.label} className="space-y-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-brand-orange">
                  <stat.icon className="size-5" aria-hidden />
                </span>
                {metaQuery.isPending ? (
                  <Skeleton className="h-9 w-16 bg-white/10" />
                ) : (
                  <p className="font-display text-3xl font-semibold sm:text-4xl">{stat.value}</p>
                )}
                <p className="text-sm text-white/70">{stat.label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* ------------------------------- OUR STORY ----------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <SectionHeading
              kicker="Our story"
              title="From a shared spreadsheet to a city-wide calendar"
            />
          </Reveal>
          <Reveal className="space-y-5 text-base leading-relaxed text-muted-foreground">
            <p>
              Eventora started the way most good weekends do — with friends trying to figure out what was
              actually happening in their city. A gig here, a founders meetup there, a food festival most
              people heard about only after it ended. So we did what any reasonable group would do: we made
              a spreadsheet. The spreadsheet became a newsletter, the newsletter became a waitlist, and the
              waitlist became Eventora.
            </p>
            <p>
              Today we work with organizers across India to keep every kind of get-together in one calm,
              browsable place — stadium concerts, startup mixers, stand-up nights, chai tastings. We review
              every listing before it goes live, keep pricing honest, and treat registration as a
              reservation rather than a checkout queue. Fewer tabs, fewer missed plans, more nights worth
              remembering.
            </p>
          </Reveal>
        </div>
      </section>

      {/* -------------------------------- VALUES ------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="What we believe"
            title="Four principles behind every listing"
            description="They sound simple. Keeping them honest at scale is the actual work."
          />
        </Reveal>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {VALUES.map((value) => (
            <motion.div
              key={value.title}
              variants={fadeUpItem}
              className="rounded-3xl border bg-card p-6 shadow-card-sm"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-brand-purple">
                <value.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-brand-ink">{value.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{value.copy}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ----------------------------- HOW IT WORKS ---------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="How Eventora works"
            title="Three steps to your next plan"
            description="No checkout queues, no card details, no fine print the size of a ticket stub."
          />
        </Reveal>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="mt-10 grid gap-6 md:grid-cols-3"
        >
          {STEPS.map((step) => (
            <motion.div
              key={step.title}
              variants={fadeUpItem}
              className="rounded-3xl border bg-card p-6 shadow-card-sm"
            >
              <span
                className="font-display text-5xl font-semibold leading-none text-stroke-ink"
                aria-hidden
              >
                {step.number}
              </span>
              <div className="mt-5 flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-brand-purple">
                  <step.icon className="size-5" aria-hidden />
                </span>
                <h3 className="font-display text-xl font-semibold text-brand-ink">{step.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.copy}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ------------------------------- CTA STRIP ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pt-0 pb-16 sm:px-6 sm:pb-24 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-brand-ink px-8 py-12 text-center text-white sm:px-14 sm:py-14">
            <div
              className="absolute -top-24 -left-24 size-72 rounded-full bg-brand-purple/40 blur-3xl"
              aria-hidden
            />
            <div
              className="absolute -right-16 -bottom-24 size-72 rounded-full bg-brand-coral/25 blur-3xl"
              aria-hidden
            />
            <div className="relative z-10 mx-auto max-w-2xl space-y-5">
              <h2 className="font-display text-3xl font-semibold sm:text-4xl">
                Ready to find your next plan?
              </h2>
              <p className="text-base leading-relaxed text-white/75">
                Browse what is coming up in your city, reserve a seat in a minute, and let us handle the
                reminders.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-1">
                <Button
                  className="rounded-full bg-brand-purple hover:bg-brand-violet"
                  onClick={() => navigate('events')}
                >
                  Explore events
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  onClick={() => navigate('contact')}
                >
                  Contact team
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
