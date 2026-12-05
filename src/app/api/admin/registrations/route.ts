import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, requireAdmin } from '@/lib/api-helpers'
import { toBookingDto } from '@/lib/serialize'
import type { AdminRegistrationsResponse } from '@/lib/types'

const BOOKING_STATUSES = ['CONFIRMED', 'CANCELLED', 'PENDING'] as const

/**
 * GET /api/admin/registrations — paginated booking list with search filters.
 * Query: q (reference / user name / user email), eventId, status, page, pageSize
 */
export async function GET(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim() ?? ''
  const eventId = sp.get('eventId')?.trim() ?? ''
  const statusParam = sp.get('status')?.trim() ?? ''
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1)
  const pageSize = Math.min(100, Math.max(1, Number(sp.get('pageSize') ?? '10') || 10))

  const where: Prisma.BookingWhereInput = {}
  if (q) {
    where.OR = [
      { reference: { contains: q } },
      { user: { name: { contains: q } } },
      { user: { email: { contains: q } } },
    ]
  }
  if (eventId) where.eventId = eventId
  if (statusParam && (BOOKING_STATUSES as readonly string[]).includes(statusParam)) {
    where.status = statusParam
  }

  const include = {
    user: { select: { id: true, name: true, email: true } },
    event: { include: { category: true } },
  } as const

  const [total, bookings] = await Promise.all([
    db.booking.count({ where }),
    db.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include,
    }),
  ])

  const payload: AdminRegistrationsResponse = {
    registrations: bookings.map((booking) => ({ ...toBookingDto(booking), user: booking.user })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
  return ok(payload)
}
