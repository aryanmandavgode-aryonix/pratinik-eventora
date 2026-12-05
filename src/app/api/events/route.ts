import { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok } from '@/lib/api-helpers'
import { toEventDto } from '@/lib/serialize'
import type { EventsResponse } from '@/lib/types'

/**
 * GET /api/events — public event discovery.
 * Query: q, category (slug), city, date (any|week|month|quarter),
 *        sort (date_asc|trending|price_asc|price_desc|newest),
 *        featured=true, page, pageSize, limit
 * Only PUBLISHED, upcoming events are listed publicly.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim() ?? ''
  const categorySlug = sp.get('category')?.trim() ?? ''
  const city = sp.get('city')?.trim() ?? ''
  const dateFilter = sp.get('date') ?? 'any'
  const sort = sp.get('sort') ?? 'date_asc'
  const featured = sp.get('featured') === 'true'
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1)
  const pageSize = Math.min(24, Math.max(1, Number(sp.get('pageSize') ?? '12') || 12))
  const limitParam = sp.get('limit')

  const now = new Date()
  const where: Prisma.EventWhereInput = {
    status: 'PUBLISHED',
    date: { gte: now },
  }

  if (q) {
    where.OR = [
      { title: { contains: q } },
      { description: { contains: q } },
      { city: { contains: q } },
      { venue: { contains: q } },
      { organizer: { contains: q } },
    ]
  }
  if (categorySlug) where.category = { slug: categorySlug }
  if (city) where.city = { contains: city }
  if (featured) where.featured = true

  if (dateFilter === 'week') {
    where.date = { gte: now, lte: new Date(now.getTime() + 7 * 86_400_000) }
  } else if (dateFilter === 'month') {
    where.date = { gte: now, lte: new Date(now.getTime() + 31 * 86_400_000) }
  } else if (dateFilter === 'quarter') {
    where.date = { gte: now, lte: new Date(now.getTime() + 92 * 86_400_000) }
  }

  let orderBy: Prisma.EventOrderByWithRelationInput[]
  switch (sort) {
    case 'trending':
      orderBy = [{ seatsBooked: 'desc' }, { date: 'asc' }]
      break
    case 'price_asc':
      orderBy = [{ price: 'asc' }, { date: 'asc' }]
      break
    case 'price_desc':
      orderBy = [{ price: 'desc' }, { date: 'asc' }]
      break
    case 'newest':
      orderBy = [{ createdAt: 'desc' }]
      break
    default:
      orderBy = [{ date: 'asc' }]
  }

  const include = { category: true } as const

  if (limitParam) {
    const limit = Math.min(24, Math.max(1, Number(limitParam) || 8))
    const events = await db.event.findMany({ where, orderBy, take: limit, include })
    const payload: EventsResponse = {
      events: events.map(toEventDto),
      total: events.length,
      page: 1,
      pageSize: limit,
      totalPages: 1,
    }
    return ok(payload)
  }

  const [total, events] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include,
    }),
  ])

  const payload: EventsResponse = {
    events: events.map(toEventDto),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
  return ok(payload)
}
