'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Archive,
  Ban,
  CalendarPlus,
  Ellipsis,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  ServerOff,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Pagination } from '@/components/shared/pagination'
import { EventStatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, ApiError } from '@/lib/api-client'
import { formatDate, formatNumber, formatPrice, formatTime } from '@/lib/format'
import type { AdminEventRow, EventStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store/app'

const PRIMARY_BUTTON = 'rounded-full bg-brand-purple text-white hover:bg-brand-violet'

interface AdminEventsPage {
  events: AdminEventRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

type StatusFilter = 'all' | EventStatus

interface ConfirmAction {
  kind: 'cancel' | 'archive' | 'delete'
  event: AdminEventRow
}

const STATUS_TOASTS: Record<EventStatus, string> = {
  PUBLISHED: 'Event published.',
  DRAFT: 'Event unpublished.',
  CANCELLED: 'Event cancelled. Active registrations were cancelled as well.',
  ARCHIVED: 'Event archived.',
}

function seatsPct(row: AdminEventRow): number {
  if (row.capacity <= 0) return 0
  return Math.min(100, Math.round((row.seatsBooked / row.capacity) * 100))
}

function EventThumb({ row }: { row: AdminEventRow }) {
  const [failed, setFailed] = useState(false)

  if (failed || !row.coverImage) {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <CalendarPlus className="size-4" aria-hidden />
      </div>
    )
  }

  if (!row.coverImage.startsWith('/')) {
    return (
      <img
        src={row.coverImage}
        alt={row.title}
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-lg object-cover"
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <Image
      src={row.coverImage}
      alt={row.title}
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

export function EventsTab() {
  const navigate = useAppStore((s) => s.navigate)
  const queryClient = useQueryClient()

  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const handleStatusChange = (value: StatusFilter) => {
    setStatus(value)
    setPage(1)
  }

  const eventsQuery = useQuery({
    queryKey: ['admin-events', { q, status, page }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '10' })
      if (q) params.set('q', q)
      if (status !== 'all') params.set('status', status)
      return api<AdminEventsPage>(`/api/admin/events?${params.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const invalidateCaches = (slug?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['admin-events'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
    if (slug) void queryClient.invalidateQueries({ queryKey: ['event', slug] })
  }

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: EventStatus }) =>
      api<{ event: AdminEventRow }>(`/api/admin/events/${id}`, { method: 'PATCH', body: { status: next } }),
    onSuccess: (data, variables) => {
      invalidateCaches(data.event.slug)
      toast.success(STATUS_TOASTS[variables.next])
      setConfirm(null)
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Could not update the event. Please try again.')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api<{ message: string }>(`/api/admin/events/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateCaches()
      toast.success('Event deleted.')
      setConfirm(null)
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : 'Could not delete the event. Please try again.')
      setConfirm(null)
    },
  })

  const events = eventsQuery.data?.events ?? []
  const totalPages = eventsQuery.data?.totalPages ?? 1
  const total = eventsQuery.data?.total ?? 0
  const isRefreshing = eventsQuery.isFetching && !eventsQuery.isPending

  const handleNewEvent = () => {
    navigate('admin', { tab: 'event-form' })
  }

  const handleEdit = (row: AdminEventRow) => {
    navigate('admin', { tab: 'event-form', id: row.id })
  }

  const confirmLoading = statusMutation.isPending || deleteMutation.isPending

  const confirmCopy: Record<ConfirmAction['kind'], { title: string; description: string; label: string }> = {
    cancel: {
      title: 'Cancel this event?',
      description: `All ${
        confirm?.event.bookingCount ?? 0
      } active registration(s) will be cancelled and the event marked as cancelled.`,
      label: 'Cancel event',
    },
    archive: {
      title: 'Archive this event?',
      description: 'The event will be hidden from the public site and kept for your records. Registrations are not affected.',
      label: 'Archive event',
    },
    delete: {
      title: 'Delete this event permanently?',
      description: 'This removes the event and its registration history from Eventora. This cannot be undone.',
      label: 'Delete forever',
    },
  }

  function renderActionMenu(row: AdminEventRow) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Actions for ${row.title}`}>
            <Ellipsis className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem className="gap-2" onClick={() => handleEdit(row)}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </DropdownMenuItem>
          {row.status === 'DRAFT' && (
            <DropdownMenuItem className="gap-2" onClick={() => statusMutation.mutate({ id: row.id, next: 'PUBLISHED' })}>
              <Eye className="size-4" aria-hidden />
              Publish
            </DropdownMenuItem>
          )}
          {row.status === 'PUBLISHED' && (
            <DropdownMenuItem className="gap-2" onClick={() => statusMutation.mutate({ id: row.id, next: 'DRAFT' })}>
              <EyeOff className="size-4" aria-hidden />
              Unpublish
            </DropdownMenuItem>
          )}
          {(row.status === 'PUBLISHED' || row.status === 'DRAFT') && (
            <DropdownMenuItem
              className="gap-2 text-destructive focus:text-destructive"
              onClick={() => setConfirm({ kind: 'cancel', event: row })}
            >
              <Ban className="size-4" aria-hidden />
              Cancel event
            </DropdownMenuItem>
          )}
          {(row.status === 'CANCELLED' || row.status === 'DRAFT') && (
            <DropdownMenuItem className="gap-2" onClick={() => setConfirm({ kind: 'archive', event: row })}>
              <Archive className="size-4" aria-hidden />
              Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-2 text-destructive focus:text-destructive"
            onClick={() => setConfirm({ kind: 'delete', event: row })}
          >
            <Trash2 className="size-4" aria-hidden />
            Delete permanently
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  if (eventsQuery.isError) {
    const denied = eventsQuery.error instanceof ApiError && eventsQuery.error.status === 403
    if (denied) return <AccessDenied />
    return (
      <EmptyState
        icon={ServerOff}
        title="Couldn't load events"
        description="Something went wrong while fetching your events. Please try again."
        action={
          <Button type="button" className={PRIMARY_BUTTON} onClick={() => void eventsQuery.refetch()}>
            Try again
          </Button>
        }
      />
    )
  }

  return (
    <motion.div
      className="space-y-5"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <Card className="rounded-3xl border-border py-4 shadow-card-sm">
        <CardContent className="grid gap-3 px-4 md:grid-cols-[1.5fr_1fr_auto] md:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search title, city, venue, organizer…"
              aria-label="Search events"
              className="rounded-full pl-10"
            />
          </div>
          <Select value={status} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-full rounded-full md:w-[170px]" aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="PUBLISHED">Published</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
              <SelectItem value="ARCHIVED">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" onClick={handleNewEvent} className={cn('rounded-full', PRIMARY_BUTTON)}>
            <Plus className="size-4" aria-hidden />
            New event
          </Button>
        </CardContent>
      </Card>

      {eventsQuery.isPending ? (
        <>
          <div className="rounded-3xl border bg-card p-4" aria-busy="true">
            <TableSkeleton rows={6} />
          </div>
          <div className="space-y-3 md:hidden" aria-hidden>
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <Skeleton className="size-10 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-8 w-full rounded-full" />
              </div>
            ))}
          </div>
        </>
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="No events found"
          description="Adjust filters or create your first event."
          action={
            <Button type="button" className={cn('rounded-full', PRIMARY_BUTTON)} onClick={handleNewEvent}>
              <Plus className="size-4" aria-hidden />
              New event
            </Button>
          }
        />
      ) : (
        <>
          <Card className="hidden overflow-hidden rounded-3xl border-border py-0 shadow-card-sm md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-5 py-3">Event</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Seats</TableHead>
                  <TableHead className="text-center">Bookings</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="px-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={cn(isRefreshing && 'opacity-70 transition-opacity')}>
                {events.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <EventThumb row={row} />
                        <div className="min-w-0">
                          <p className="line-clamp-1 max-w-[240px] font-medium text-brand-ink">{row.title}</p>
                          <p className="text-xs text-muted-foreground">{row.city}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="rounded-full">
                        {row.category.name}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{formatDate(row.date)}</p>
                      <p className="text-xs text-muted-foreground">{formatTime(row.date)}</p>
                    </TableCell>
                    <TableCell className="text-sm font-medium text-brand-ink">{formatPrice(row.price)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={seatsPct(row)}
                          className="h-1.5 w-16"
                          aria-label={`${row.seatsBooked} of ${row.capacity} seats booked`}
                        />
                        <span className="text-xs text-muted-foreground">
                          {row.seatsBooked}/{row.capacity}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-sm">{formatNumber(row.bookingCount)}</TableCell>
                    <TableCell>
                      <EventStatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="px-5 text-right">{renderActionMenu(row)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="space-y-3 md:hidden">
            {events.map((row) => (
              <article key={row.id} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <EventThumb row={row} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-medium text-brand-ink">{row.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {row.city} {'\u00b7'} {formatDate(row.date)} {'\u00b7'} {formatTime(row.date)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="rounded-full">
                        {row.category.name}
                      </Badge>
                      <EventStatusBadge status={row.status} />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <span className="font-medium text-brand-ink">{formatPrice(row.price)}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Progress
                      value={seatsPct(row)}
                      className="h-1.5 w-16"
                      aria-label={`${row.seatsBooked} of ${row.capacity} seats booked`}
                    />
                    {row.seatsBooked}/{row.capacity} seats
                  </span>
                  <span className="text-xs text-muted-foreground">{formatNumber(row.bookingCount)} bookings</span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => handleEdit(row)}
                  >
                    <Pencil className="size-3.5" aria-hidden />
                    Edit
                  </Button>
                  {renderActionMenu(row)}
                </div>
              </article>
            ))}
          </div>

          <div className="flex flex-col items-center gap-3 pt-1 sm:flex-row sm:justify-between">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {isRefreshing ? 'Refreshing…' : `${formatNumber(total)} ${total === 1 ? 'event' : 'events'}`}
              {' \u00b7 '}
              page {page} of {formatNumber(totalPages)}
            </p>
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={setPage}
              disabled={eventsQuery.isPlaceholderData || isRefreshing}
            />
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        title={confirm ? confirmCopy[confirm.kind].title : ''}
        description={confirm ? confirmCopy[confirm.kind].description : ''}
        confirmLabel={confirm ? confirmCopy[confirm.kind].label : 'Confirm'}
        destructive={confirm?.kind === 'cancel' || confirm?.kind === 'delete'}
        loading={confirmLoading}
        onConfirm={() => {
          if (!confirm) return
          if (confirm.kind === 'delete') {
            deleteMutation.mutate(confirm.event.id)
          } else {
            statusMutation.mutate({
              id: confirm.event.id,
              next: confirm.kind === 'cancel' ? 'CANCELLED' : 'ARCHIVED',
            })
          }
        }}
      />
    </motion.div>
  )
}
