import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { slugify } from '@/lib/slug'
import { categorySchema } from '@/lib/validation'
import { toCategoryDto } from '@/lib/serialize'
import type { AdminCategoryRow } from '@/lib/types'

/**
 * GET /api/admin/categories — every category with its event total and the
 * number of active (CONFIRMED / PENDING) registrations it holds.
 */
export async function GET(_req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const categories = await db.category.findMany({ orderBy: { name: 'asc' } })

  const rows: AdminCategoryRow[] = await Promise.all(
    categories.map(async (category) => {
      const [totalEvents, activeBookings] = await Promise.all([
        db.event.count({ where: { categoryId: category.id } }),
        db.booking.count({
          where: { status: { in: ['CONFIRMED', 'PENDING'] }, event: { categoryId: category.id } },
        }),
      ])
      return { ...toCategoryDto(category, totalEvents), totalEvents, activeBookings }
    }),
  )

  return ok({ categories: rows })
}

/**
 * POST /api/admin/categories — create a category.
 * Duplicate names are refused case-insensitively; the slug is generated from
 * the name and de-duplicated with a numeric suffix.
 */
export async function POST(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const parsed = await parseBody(req, categorySchema)
  if (!parsed.success) return parsed.response
  const body = parsed.data

  const [exactMatch, existingNames] = await Promise.all([
    db.category.findFirst({ where: { name: body.name } }),
    db.category.findMany({ select: { name: true } }),
  ])
  const duplicate =
    exactMatch !== null ||
    existingNames.some((category) => category.name.toLowerCase() === body.name.toLowerCase())
  if (duplicate) return fail('A category with this name already exists.', 409)

  const baseSlug = slugify(body.name) || 'category'
  let slug = baseSlug
  for (let attempt = 2; attempt < 100; attempt++) {
    const clash = await db.category.findUnique({ where: { slug } })
    if (!clash) break
    slug = `${baseSlug}-${attempt}`
  }

  const category = await db.category.create({
    data: {
      name: body.name,
      slug,
      description: body.description ?? null,
      icon: body.icon,
      color: body.color,
    },
  })

  const payload: AdminCategoryRow = {
    ...toCategoryDto(category, 0),
    totalEvents: 0,
    activeBookings: 0,
  }
  return ok({ category: payload }, 201)
}
