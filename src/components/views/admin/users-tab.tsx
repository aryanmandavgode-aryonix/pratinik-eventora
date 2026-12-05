'use client'

import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  History,
  MoreHorizontal,
  Search,
  ServerOff,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { BookingStatusBadge } from '@/components/shared/status-badge'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Pagination } from '@/components/shared/pagination'
import { SectionHeading } from '@/components/shared/section-heading'
import { TableSkeleton } from '@/components/shared/skeletons'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'
import { api, ApiError } from '@/lib/api-client'
import { formatDateTime, formatDate, formatNumber, formatPrice, initials } from '@/lib/format'
import type { AdminUserDetail, AdminUsersResponse, PublicUser, UserRole } from '@/lib/types'

const PAGE_SIZE = 12
const SEARCH_DEBOUNCE_MS = 300

type AdminUserRow = AdminUsersResponse['users'][number]

interface RoleTarget {
  user: AdminUserRow
  role: UserRole
}

interface HistoryState {
  open: boolean
  userId: string | null
}

function apiErrorMessage(error: Error): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}

function RoleBadge({ role }: { role: UserRole }) {
  if (role === 'ADMIN') {
    return (
      <Badge className="gap-1 bg-brand-violet/15 text-brand-violet ring-1 ring-inset ring-brand-violet/30">
        <ShieldCheck className="size-3" aria-hidden /> ADMIN
      </Badge>
    )
  }
  return <Badge variant="secondary">USER</Badge>
}

export function UsersTab() {
  const queryClient = useQueryClient()
  const navigate = useAppStore((state) => state.navigate)
  const currentUser = useAuthStore((state) => state.user)

  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [roleTarget, setRoleTarget] = useState<RoleTarget | null>(null)
  const [history, setHistory] = useState<HistoryState>({ open: false, userId: null })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const usersQuery = useQuery({
    queryKey: ['admin-users', { q, page }],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      params.set('page', String(page))
      params.set('pageSize', String(PAGE_SIZE))
      return api<AdminUsersResponse>(`/api/admin/users?${params.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const historyQuery = useQuery({
    queryKey: ['admin-user', history.userId],
    queryFn: () => api<AdminUserDetail>(`/api/admin/users/${history.userId}`),
    enabled: history.open && history.userId !== null,
  })

  const roleMutation = useMutation({
    mutationFn: async ({ user, role }: { user: AdminUserRow; role: UserRole }) =>
      api<{ user: PublicUser }>(`/api/admin/users/${user.id}`, { method: 'PATCH', body: { role } }),
    onSuccess: (_data, { user, role }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-user', user.id] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(role === 'ADMIN' ? `${user.name} is now an admin.` : `${user.name} is no longer an admin.`)
      setRoleTarget(null)
    },
    onError: (error: Error) => {
      toast.error(apiErrorMessage(error))
    },
  })

  const isSelf = (user: AdminUserRow) => currentUser?.id === user.id

  const data = usersQuery.data
  const rows = data?.users ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const historyData = historyQuery.data

  return (
    <div className="space-y-8">
      <SectionHeading
        kicker="Community"
        title="Users"
        description="Accounts, roles and booking activity."
      />

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name or email…"
            aria-label="Search users"
            className="rounded-full pl-9"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="font-semibold text-brand-ink">{formatNumber(total)}</span> users
        </p>
      </div>

      {usersQuery.isPending ? (
        <div className="rounded-3xl border bg-card p-5 shadow-card-sm">
          <TableSkeleton rows={6} />
        </div>
      ) : usersQuery.isError ? (
        <EmptyState
          icon={ServerOff}
          title="Could not load users"
          description="The server did not respond. Check the connection and try again."
          action={
            <Button variant="outline" className="rounded-full" onClick={() => usersQuery.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          description="Try a different name or email to find the account you are looking for."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-3xl border bg-card shadow-card-sm md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    User
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Role
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Bookings
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Cancelled
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Spent
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Joined
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((user) => (
                  <TableRow key={user.id} className="border-border">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback className="bg-brand-purple text-xs font-semibold text-white">
                            {initials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-brand-ink">{user.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={user.role} />
                    </TableCell>
                    <TableCell className="text-sm">{formatNumber(user.bookingCount)}</TableCell>
                    <TableCell className="text-sm">{formatNumber(user.cancelledCount)}</TableCell>
                    <TableCell className="text-sm font-semibold">{user.totalSpent === 0 ? "₹0" : formatPrice(user.totalSpent)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                            aria-label={`Actions for ${user.name}`}
                          >
                            <MoreHorizontal className="size-4" aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem
                            onSelect={() => setHistory({ open: true, userId: user.id })}
                          >
                            <History className="size-4" aria-hidden /> View history
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <DropdownMenuItem
                                disabled={isSelf(user) || roleMutation.isPending}
                                className={isSelf(user) ? 'data-[disabled]:pointer-events-auto' : undefined}
                                onSelect={() => setRoleTarget({ user, role: user.role === 'USER' ? 'ADMIN' : 'USER' })}
                              >
                                {user.role === 'USER' ? (
                                  <>
                                    <ShieldCheck className="size-4" aria-hidden /> Promote to admin
                                  </>
                                ) : (
                                  <>
                                    <ShieldOff className="size-4" aria-hidden /> Demote to user
                                  </>
                                )}
                              </DropdownMenuItem>
                            </TooltipTrigger>
                            {isSelf(user) && (
                              <TooltipContent side="left">You cannot change your own role.</TooltipContent>
                            )}
                          </Tooltip>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {rows.map((user) => (
              <article
                key={user.id}
                className="space-y-3 rounded-3xl border bg-card p-4 shadow-card-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-brand-purple text-xs font-semibold text-white">
                        {initials(user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-brand-ink">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <RoleBadge role={user.role} />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Bookings</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{formatNumber(user.bookingCount)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Cancelled</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{formatNumber(user.cancelledCount)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Spent</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{user.totalSpent === 0 ? "₹0" : formatPrice(user.totalSpent)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Joined</dt>
                    <dd className="mt-0.5 font-semibold text-brand-ink">{formatDate(user.createdAt)}</dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setHistory({ open: true, userId: user.id })}
                  >
                    <History className="size-3.5" aria-hidden /> History
                  </Button>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        disabled={isSelf(user) || roleMutation.isPending}
                        onClick={() => setRoleTarget({ user, role: user.role === 'USER' ? 'ADMIN' : 'USER' })}
                      >
                        {user.role === 'USER' ? (
                          <>
                            <ShieldCheck className="size-3.5" aria-hidden /> Promote
                          </>
                        ) : (
                          <>
                            <ShieldOff className="size-3.5" aria-hidden /> Demote
                          </>
                        )}
                      </Button>
                    </TooltipTrigger>
                    {isSelf(user) && (
                      <TooltipContent>You cannot change your own role.</TooltipContent>
                    )}
                  </Tooltip>
                </div>
              </article>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={setPage}
            disabled={usersQuery.isFetching}
            className="mt-2"
          />
        </>
      )}

      <ConfirmDialog
        open={roleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !roleMutation.isPending) setRoleTarget(null)
        }}
        title={
          roleTarget?.role === 'ADMIN'
            ? `Make ${roleTarget.user.name} an admin?`
            : `Remove admin from ${roleTarget?.user.name ?? ''}?`
        }
        description={
          roleTarget?.role === 'ADMIN'
            ? 'Admins can create events, manage registrations and change roles.'
            : 'They will keep their bookings but lose console access.'
        }
        confirmLabel={roleTarget?.role === 'ADMIN' ? 'Promote' : 'Remove admin'}
        destructive={roleTarget?.role === 'USER'}
        loading={roleMutation.isPending}
        onConfirm={() => {
          if (roleTarget) roleMutation.mutate({ user: roleTarget.user, role: roleTarget.role })
        }}
      />

      <Dialog
        open={history.open}
        onOpenChange={(open) => setHistory((prev) => ({ open, userId: open ? prev.userId : null }))}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-brand-ink">Booking history</DialogTitle>
            <DialogDescription>
              {historyData
                ? `${historyData.bookings.length} booking${historyData.bookings.length === 1 ? '' : 's'} across all events.`
                : 'Loading the full reservation record for this account.'}
            </DialogDescription>
          </DialogHeader>

          {historyQuery.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : historyQuery.isError || !historyData ? (
            <EmptyState
              icon={ServerOff}
              title="Could not load history"
              description="The server did not respond. Close and reopen this dialog to try again."
              action={
                <Button variant="outline" className="rounded-full" onClick={() => historyQuery.refetch()}>
                  Try again
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl bg-muted p-3">
                <Avatar className="size-10">
                  <AvatarFallback className="bg-brand-purple text-sm font-semibold text-white">
                    {initials(historyData.user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-brand-ink">
                    {historyData.user.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{historyData.user.email}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <RoleBadge role={historyData.user.role} />
                  <span className="text-xs text-muted-foreground">
                    Member since {formatDate(historyData.user.createdAt)}
                  </span>
                </div>
              </div>

              {historyData.bookings.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                  No bookings yet.
                </p>
              ) : (
                <div className="fancy-scroll max-h-96 divide-y divide-border overflow-y-auto pr-1">
                  {historyData.bookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate('event', { slug: booking.event.slug })}
                          className="line-clamp-1 text-left text-sm font-semibold text-brand-ink underline-offset-4 hover:text-brand-purple hover:underline"
                        >
                          {booking.event.title}
                        </button>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(booking.event.date)} · {booking.event.city}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span className="font-semibold text-brand-ink">{booking.quantity} ×</span>{' '}
                          {formatPrice(booking.totalPrice)} ·{' '}
                          <span className="font-mono">{booking.reference}</span>
                        </p>
                      </div>
                      <BookingStatusBadge status={booking.status} />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
