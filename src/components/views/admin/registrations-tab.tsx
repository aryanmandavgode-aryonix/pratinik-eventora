'use client'

import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Search, ServerOff, Ticket } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { BookingStatusBadge } from '@/components/shared/status-badge'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Pagination } from '@/components/shared/pagination'
import { SectionHeading } from '@/components/shared/section-heading'
import { TableSkeleton } from '@/components/shared/skeletons'
import { api, ApiError } from '@/lib/api-client'
import { formatDate, formatNumber, formatPrice, initials } from '@/lib/format'
import type {
  AdminEventRow,
  AdminRegistrationsResponse,
  BookingDto,
  BookingStatus,
} from '@/lib/types'

const PAGE_SIZE = 10
const SEARCH_DEBOUNCE_MS = 300

const STATUS_OPTIONS: Array<{ value: 'all' | BookingStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'PENDING', label: 'Pending' },
]

type RegistrationRow = AdminRegistrationsResponse['registrations'][number]
type StatusFilter = 'all' | BookingStatus

function apiErrorMessage(error: Error): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}

function canCancel(row: RegistrationRow): boolean {
  return row.status !== 'CANCELLED' && new Date(row.event.date).getTime() > Date.now()
}

export function RegistrationsTab() {
  const queryClient = useQueryClient()

  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')
  const [eventId, setEventId] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [cancelTarget, setCancelTarget] = useState<RegistrationRow | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const eventsQuery = useQuery({
    queryKey: ['admin-events', { pageSize: 24 }],
    queryFn: async () => {
      const data = await api<{ events: AdminEventRow[] }>('/api/admin/events?pageSize=24')
      return data.events
    },
  })

  const registrationsQuery = useQuery({
    queryKey: ['admin-registrations', { q, eventId, status, page }],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (eventId !== 'all') params.set('eventId', eventId)
      if (status !== 'all') params.set('status', status)
      params.set('page', String(page))
      params.set('pageSize', String(PAGE_SIZE))
      return api<AdminRegistrationsResponse>(`/api/admin/registrations?${params.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const cancelMutation = useMutation({
    mutationFn: async (id: string) =>
      api<{ booking: BookingDto }>(`/api/admin/registrations/${id}`, {
        method: 'PATCH',
        body: { action: 'cancel' },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-registrations'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success('Registration cancelled.')
      setCancelTarget(null)
    },
    onError: (error: Error) => {
      toast.error(apiErrorMessage(error))
    },
  })

  const handleStatusChange = (value: string) => {
    setStatus(value as StatusFilter)
    setPage(1)
  }

  const handleEventChange = (value: string) => {
    setEventId(value)
    setPage(1)
  }

  const data = registrationsQuery.data
  const rows = data?.registrations ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const isLoading = registrationsQuery.isPending
  const isError = registrationsQuery.isError

  return (
    <div className="space-y-8">
      <SectionHeading
        kicker="Bookings"
        title="Registrations"
        description="Every reservation across all events, searchable and actionable."
      />

      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 rounded-3xl border bg-card p-4 shadow-card-sm">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_1.2fr_1fr]">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search name, email or reference…"
                aria-label="Search registrations"
                className="rounded-full pl-9"
              />
            </div>

            <Select value={eventId} onValueChange={handleEventChange}>
              <SelectTrigger className="w-full rounded-full" aria-label="Filter by event">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {(eventsQuery.data ?? []).map((event) => (
                  <SelectItem key={event.id} value={event.id}>
                    {event.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={status} onValueChange={handleStatusChange}>
              <SelectTrigger className="w-full rounded-full" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="font-semibold text-brand-ink">{formatNumber(total)}</span> registrations
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-3xl border bg-card p-5 shadow-card-sm">
          <TableSkeleton rows={6} />
        </div>
      ) : isError ? (
        <EmptyState
          icon={ServerOff}
          title="Could not load registrations"
          description="The server did not respond. Check the connection and try again."
          action={
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => registrationsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No registrations found"
          description="Try a different search, event or status filter to find what you are looking for."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-3xl border bg-card shadow-card-sm md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Reference
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Attendee
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Event
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Seats
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Total
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Booked on
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="border-border">
                    <TableCell>
                      <span className="inline-block rounded bg-muted px-2 py-1 font-mono text-xs font-bold text-brand-ink">
                        {row.reference}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback className="bg-muted text-xs font-semibold text-brand-ink">
                            {initials(row.user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-brand-ink">
                            {row.user.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{row.user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="line-clamp-1 max-w-[220px] text-sm font-medium text-brand-ink">
                        {row.event.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(row.event.date)} · {row.event.city}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm">{row.quantity}</TableCell>
                    <TableCell className="text-sm font-semibold">{formatPrice(row.totalPrice)}</TableCell>
                    <TableCell>
                      <BookingStatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(row.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      {canCancel(row) ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setCancelTarget(row)}
                        >
                          Cancel
                        </Button>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          <span aria-hidden>—</span>
                          <span className="sr-only">No action available</span>
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {rows.map((row) => (
              <article
                key={row.id}
                className="space-y-3 rounded-3xl border bg-card p-4 shadow-card-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-block rounded bg-muted px-2 py-1 font-mono text-xs font-bold text-brand-ink">
                      {row.reference}
                    </span>
                    <p className="mt-2 truncate text-sm font-semibold text-brand-ink">
                      {row.user.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{row.user.email}</p>
                  </div>
                  <BookingStatusBadge status={row.status} />
                </div>

                <Separator />

                <div className="min-w-0">
                  <p className="line-clamp-1 text-sm font-medium text-brand-ink">
                    {row.event.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(row.event.date)} · {row.event.city}
                  </p>
                </div>

                <dl className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Seats</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{row.quantity}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Total</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{formatPrice(row.totalPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Booked on</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{formatDate(row.createdAt)}</dd>
                  </div>
                </dl>

                {canCancel(row) && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setCancelTarget(row)}
                  >
                    Cancel
                  </Button>
                )}
              </article>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={setPage}
            disabled={registrationsQuery.isFetching}
            className="mt-2"
          />
        </>
      )}

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open && !cancelMutation.isPending) setCancelTarget(null)
        }}
        title="Cancel this registration?"
        description="This will release the seats and notify the flow. The attendee keeps their record with a cancelled status."
        confirmLabel="Cancel registration"
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id)
        }}
      />
    </div>
  )
}
