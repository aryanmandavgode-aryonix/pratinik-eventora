import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import type { Category, Event } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { slugify } from '@/lib/slug'
import { eventCreateSchema, EVENT_STATUSES } from '@/lib/validation'
import { toEventDto } from '@/lib/serialize'
import type { AdminEventRow } from '@/lib/types'

type AdminEventRowData = Event & { category: Category; _count: { bookings: number } }

function toAdminEventRow(row: AdminEventRowData): AdminEventRow {
  return { ...toEventDto(row), bookingCount: row._count.bookings }
}

/**
 * GET /api/admin/events — paginated management list.
 * Unlike the public catalogue, this shows every status (drafts and archives
 * included) and has no date filter.
 * Query: q, status (DRAFT|PUBLISHED|CANCELLED|ARCHIVED), page, pageSize
 */
export async function GET(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim() ?? ''
  const statusParam = sp.get('status')?.trim() ?? ''
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1)
  const pageSize = Math.min(100, Math.max(1, Number(sp.get('pageSize') ?? '10') || 10))

  const where: Prisma.EventWhereInput = {}
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { city: { contains: q } },
      { venue: { contains: q } },
      { organizer: { contains: q } },
    ]
  }
  if (statusParam && (EVENT_STATUSES as readonly string[]).includes(statusParam)) {
    where.status = statusParam
  }

  const include = { category: true, _count: { select: { bookings: true } } } as const

  const [total, events] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: [{ date: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include,
    }),
  ])

  return ok({
    events: events.map(toAdminEventRow),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  })
}

/**
 * POST /api/admin/events — create a new event.
 * Slug is generated from the provided slug (or the title) and de-duplicated
 * with a numeric suffix. Seats start at zero.
 */
export async function POST(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const parsed = await parseBody(req, eventCreateSchema)
  if (!parsed.success) return parsed.response
  const body = parsed.data

  const category = await db.category.findUnique({ where: { id: body.categoryId } })
  if (!category) return fail('Selected category was not found.', 400)

  const baseSlug = slugify(body.slug ?? body.title) || 'event'
  let slug = baseSlug
  for (let attempt = 2; attempt < 100; attempt++) {
    const clash = await db.event.findUnique({ where: { slug } })
    if (!clash) break
    slug = `${baseSlug}-${attempt}`
  }

  const created = await db.event.create({
    data: {
      title: body.title,
      slug,
      description: body.description,
      categoryId: body.categoryId,
      organizer: body.organizer,
      venue: body.venue,
      city: body.city,
      date: new Date(body.date),
      endTime: body.endTime ? new Date(body.endTime) : null,
      price: body.price,
      capacity: body.capacity,
      coverImage: body.coverImage,
      status: body.status,
      featured: body.featured,
      tags: body.tags ?? '',
      seatsBooked: 0,
    },
    include: { category: true, _count: { select: { bookings: true } } },
  })

  return ok({ event: toAdminEventRow(created) }, 201)
}
