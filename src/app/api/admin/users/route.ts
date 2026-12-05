import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, requireAdmin } from '@/lib/api-helpers'
import type { AdminUsersResponse } from '@/lib/types'

/**
 * GET /api/admin/users — paginated user directory with per-user booking
 * statistics aggregated in three concurrent groupBy queries.
 * Query: q (name / email), page, pageSize (default 12, max 100)
 */
export async function GET(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim() ?? ''
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1)
  const pageSize = Math.min(100, Math.max(1, Number(sp.get('pageSize') ?? '12') || 12))

  const where: Prisma.UserWhereInput = {}
  if (q) {
    where.OR = [{ name: { contains: q } }, { email: { contains: q } }]
  }

  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  const ids = users.map((user) => user.id)
  const [bookingCounts, cancelledCounts, spentTotals] = await Promise.all([
    db.booking.groupBy({
      by: ['userId'],
      where: { userId: { in: ids } },
      _count: { _all: true },
    }),
    db.booking.groupBy({
      by: ['userId'],
      where: { userId: { in: ids }, status: 'CANCELLED' },
      _count: { _all: true },
    }),
    db.booking.groupBy({
      by: ['userId'],
      where: { userId: { in: ids }, status: 'CONFIRMED' },
      _sum: { totalPrice: true },
    }),
  ])

  const bookingsByUser = new Map(bookingCounts.map((group) => [group.userId, group._count._all]))
  const cancelledByUser = new Map(cancelledCounts.map((group) => [group.userId, group._count._all]))
  const spentByUser = new Map(spentTotals.map((group) => [group.userId, group._sum.totalPrice ?? 0]))

  const payload: AdminUsersResponse = {
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      createdAt: user.createdAt.toISOString(),
      bookingCount: bookingsByUser.get(user.id) ?? 0,
      cancelledCount: cancelledByUser.get(user.id) ?? 0,
      totalSpent: spentByUser.get(user.id) ?? 0,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
  return ok(payload)
}
