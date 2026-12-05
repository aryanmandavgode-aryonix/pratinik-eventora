'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2, RotateCcw, Search, SearchX, ServerOff, SlidersHorizontal, X } from 'lucide-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EventCard } from '@/components/shared/event-card'
import { EmptyState } from '@/components/shared/empty-state'
import { Pagination } from '@/components/shared/pagination'
import { EventGridSkeleton } from '@/components/shared/skeletons'
import { api } from '@/lib/api-client'
import { formatNumber } from '@/lib/format'
import { useAppStore, type RouteParams } from '@/store/app'
import { cn } from '@/lib/utils'
import type {
  CategoryDto,
  EventDateFilter,
  EventMetaResponse,
  EventSortKey,
  EventsResponse,
} from '@/lib/types'

const PAGE_SIZE = 12

const DATE_OPTIONS: Array<{ value: EventDateFilter; label: string }> = [
  { value: 'any', label: 'Any time' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'Next 3 months' },
]

const SORT_OPTIONS: Array<{ value: EventSortKey; label: string }> = [
  { value: 'date_asc', label: 'Soonest first' },
  { value: 'trending', label: 'Trending' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest added' },
]

const DATE_FILTER_VALUES = DATE_OPTIONS.map((option) => option.value)
const SORT_VALUES = SORT_OPTIONS.map((option) => option.value)

function toDateFilter(value: string | undefined): EventDateFilter {
  return DATE_FILTER_VALUES.includes(value as EventDateFilter)
    ? (value as EventDateFilter)
    : 'any'
}

function toSortKey(value: string | undefined): EventSortKey {
  return SORT_VALUES.includes(value as EventSortKey) ? (value as EventSortKey) : 'date_asc'
}

interface ActiveFilterChip {
  key: string
  label: string
  onRemove: () => void
}

export function EventsView() {
  const params = useAppStore((s) => s.route.params)

  const [searchDraft, setSearchDraft] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [date, setDate] = useState<EventDateFilter>('any')
  const [sort, setSort] = useState<EventSortKey>('date_asc')
  const [page, setPage] = useState(1)

  const debounceRef = useRef<number | null>(null)

  // Sync local filters when navigation params change (navbar/footer/category links).
  // Adjust state during render on a new params object identity (React's
  // "derive state from props" pattern) so in-view edits are never clobbered.
  const [appliedParams, setAppliedParams] = useState(params)
  if (appliedParams !== params) {
    setAppliedParams(params)
    setQ(params.q ?? '')
    setSearchDraft(params.q ?? '')
    setCategory(params.category ?? '')
    setCity(params.city ?? '')
    setDate(toDateFilter(params.date))
    setSort(toSortKey(params.sort))
    setPage(1)
  }

  // Debounced search: apply the draft 300ms after the last keystroke.
  useEffect(() => {
    debounceRef.current = window.setTimeout(() => {
      setQ(searchDraft.trim())
    }, 300)
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current)
    }
  }, [searchDraft])

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<CategoryDto[]>('/api/categories'),
  })

  const citiesQuery = useQuery({
    queryKey: ['events', 'meta'],
    queryFn: () => api<EventMetaResponse>('/api/events/meta'),
  })

  const eventsQuery = useQuery({
    queryKey: ['events', { q, category, city, date, sort, page }],
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (q) searchParams.set('q', q)
      if (category) searchParams.set('category', category)
      if (city) searchParams.set('city', city)
      if (date !== 'any') searchParams.set('date', date)
      searchParams.set('sort', sort)
      searchParams.set('page', String(page))
      searchParams.set('pageSize', String(PAGE_SIZE))
      return api<EventsResponse>(`/api/events?${searchParams.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const events = eventsQuery.data?.events ?? []
  const total = eventsQuery.data?.total ?? 0
  const hasActiveFilters = q !== '' || category !== '' || city !== '' || date !== 'any'

  const clearDebounce = () => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
  }

  // "Search" button / Enter key: apply the draft immediately instead of waiting.
  const flushSearch = () => {
    clearDebounce()
    const nextQ = searchDraft.trim()
    if (nextQ !== q) {
      setQ(nextQ)
      setPage(1)
    }
  }

  const clearFilters = () => {
    clearDebounce()
    setSearchDraft('')
    setQ('')
    setCategory('')
    setCity('')
    setDate('any')
    setSort('date_asc')
    setPage(1)
  }

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = []
    if (q) {
      chips.push({
        key: 'q',
        label: `Search: ${q}`,
        onRemove: () => {
          setSearchDraft('')
          setQ('')
          setPage(1)
        },
      })
    }
    if (category) {
      const match = categoriesQuery.data?.find((c) => c.slug === category)
      chips.push({
        key: 'category',
        label: `Category: ${match?.name ?? category}`,
        onRemove: () => {
          setCategory('')
          setPage(1)
        },
      })
    }
    if (city) {
      chips.push({
        key: 'city',
        label: `City: ${city}`,
        onRemove: () => {
          setCity('')
          setPage(1)
        },
      })
    }
    if (date !== 'any') {
      const match = DATE_OPTIONS.find((option) => option.value === date)
      chips.push({
        key: 'date',
        label: `When: ${match?.label ?? date}`,
        onRemove: () => {
          setDate('any')
          setPage(1)
        },
      })
    }
    return chips
  }, [q, category, city, date, categoriesQuery.data])

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const renderResults = () => {
    if (eventsQuery.isPending) return <EventGridSkeleton count={6} />

    if (eventsQuery.isError) {
      return (
        <EmptyState
          icon={ServerOff}
          title="Couldn’t load events"
          description="Something interrupted the connection while fetching upcoming events. Please try again."
          action={
            <Button
              className="rounded-full bg-brand-purple hover:bg-brand-violet"
              onClick={() => void eventsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      )
    }

    if (events.length === 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="No events match your filters"
          description="Try a different keyword, widen the date range, or clear your filters to see everything that’s coming up."
          action={
            <Button
              className="rounded-full bg-brand-purple hover:bg-brand-violet"
              onClick={clearFilters}
            >
              Clear all filters
            </Button>
          }
        />
      )
    }

    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event, index) => (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: (index % 3) * 0.06, ease: 'easeOut' }}
          >
            <EventCard event={event} />
          </motion.div>
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <header className="pb-8 pt-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <p className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">
            <span className="h-px w-8 bg-brand-coral" aria-hidden />
            Explore
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-brand-ink sm:text-5xl">
            Find your next experience.
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            {eventsQuery.isPending
              ? 'Curating upcoming events across India…'
              : eventsQuery.isError
                ? 'Live availability is unavailable right now.'
                : `${formatNumber(total)} upcoming events across India`}
          </p>
        </motion.div>
      </header>

      <div className="sticky top-16 z-40 -mx-4 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md sm:mx-0 sm:px-0">
        <div className="rounded-2xl border border-border bg-card p-3 shadow-card-sm">
          <form
            className="grid gap-2.5 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
            onSubmit={(formEvent) => {
              formEvent.preventDefault()
              flushSearch()
            }}
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={searchDraft}
                onChange={(inputEvent) => setSearchDraft(inputEvent.target.value)}
                placeholder="Search events, cities, venues…"
                aria-label="Search events"
                className="rounded-full border-border bg-background pl-10"
              />
            </div>

            <Select
              value={category || 'all'}
              onValueChange={(value) => {
                setCategory(value === 'all' ? '' : value)
                setPage(1)
              }}
            >
              <SelectTrigger
                className="w-full rounded-full border-border bg-background"
                aria-label="Filter by category"
              >
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {(categoriesQuery.data ?? []).map((cat) => (
                  <SelectItem key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={city || 'all'}
              onValueChange={(value) => {
                setCity(value === 'all' ? '' : value)
                setPage(1)
              }}
            >
              <SelectTrigger
                className="w-full rounded-full border-border bg-background"
                aria-label="Filter by city"
              >
                <SelectValue placeholder="All cities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cities</SelectItem>
                {(citiesQuery.data?.cities ?? []).map((cityName) => (
                  <SelectItem key={cityName} value={cityName}>
                    {cityName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={date}
              onValueChange={(value) => {
                setDate(toDateFilter(value))
                setPage(1)
              }}
            >
              <SelectTrigger
                className="w-full rounded-full border-border bg-background"
                aria-label="Filter by date"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="submit"
              className="rounded-full bg-brand-purple px-5 hover:bg-brand-violet"
            >
              <Search className="size-4" aria-hidden />
              Search
            </Button>
          </form>

          <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
            <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden />
            <Select value={sort} onValueChange={(value) => { setSort(toSortKey(value)); setPage(1) }}>
              <SelectTrigger
                size="sm"
                className="w-44 rounded-full border-border bg-background"
                aria-label="Sort events"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full text-muted-foreground hover:text-brand-ink"
                onClick={clearFilters}
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>

      <section className="mt-8 pb-24" aria-label="Event results">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              Showing <span className="font-semibold text-brand-ink">{events.length}</span> of{' '}
              <span className="font-semibold text-brand-ink">{formatNumber(total)}</span> events
            </span>
            {eventsQuery.isFetching && !eventsQuery.isPending && (
              <Loader2 className="size-3.5 animate-spin text-brand-violet" aria-hidden />
            )}
          </p>
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
              {activeChips.map((chip) => (
                <Badge
                  key={chip.key}
                  variant="secondary"
                  className="gap-1 rounded-full py-1 pl-3 pr-1.5 text-xs font-medium"
                >
                  {chip.label}
                  <button
                    type="button"
                    aria-label={`Remove ${chip.key} filter`}
                    onClick={chip.onRemove}
                    className="rounded-full p-0.5 transition-colors hover:bg-brand-ink/10"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </motion.div>

        <div
          className={cn(
            'mt-6 transition-opacity duration-300',
            eventsQuery.isPlaceholderData && 'opacity-70',
          )}
        >
          {renderResults()}
        </div>

        {eventsQuery.data && eventsQuery.data.totalPages > 1 && (
          <Pagination
            className="mt-10"
            page={page}
            totalPages={eventsQuery.data.totalPages}
            onChange={handlePageChange}
            disabled={eventsQuery.isFetching}
          />
        )}
      </section>
    </div>
  )
}
