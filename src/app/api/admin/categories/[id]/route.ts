import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { slugify } from '@/lib/slug'
import { categoryUpdateSchema } from '@/lib/validation'
import { toCategoryDto } from '@/lib/serialize'
import type { AdminCategoryRow } from '@/lib/types'

/**
 * PATCH /api/admin/categories/[id] — rename and restyle a category.
 * Renaming regenerates the slug; duplicate names are refused case-insensitively
 * (excluding the category itself).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params
  const parsed = await parseBody(req, categoryUpdateSchema)
  if (!parsed.success) return parsed.response
  const body = parsed.data

  const current = await db.category.findUnique({ where: { id } })
  if (!current) return fail('Category not found.', 404)

  if (body.name !== undefined) {
    const newName = body.name
    const [exactMatch, existingNames] = await Promise.all([
      db.category.findFirst({ where: { name: newName, id: { not: id } } }),
      db.category.findMany({ where: { id: { not: id } }, select: { name: true } }),
    ])
    const duplicate =
      exactMatch !== null ||
      existingNames.some((category) => category.name.toLowerCase() === newName.toLowerCase())
    if (duplicate) return fail('A category with this name already exists.', 409)
  }

  const data: { name?: string; slug?: string; description?: string; icon?: string; color?: string } = {}
  if (body.name !== undefined) {
    data.name = body.name
    // Regenerate the slug from the new name, avoiding other categories' slugs.
    const baseSlug = slugify(body.name) || 'category'
    let slug = baseSlug
    for (let attempt = 2; attempt < 100; attempt++) {
      const clash = await db.category.findUnique({ where: { slug } })
      if (!clash || clash.id === id) break
      slug = `${baseSlug}-${attempt}`
    }
    data.slug = slug
  }
  if (body.description !== undefined) data.description = body.description
  if (body.icon !== undefined) data.icon = body.icon
  if (body.color !== undefined) data.color = body.color

  const updated = await db.category.update({ where: { id }, data })

  const [totalEvents, activeBookings] = await Promise.all([
    db.event.count({ where: { categoryId: id } }),
    db.booking.count({
      where: { status: { in: ['CONFIRMED', 'PENDING'] }, event: { categoryId: id } },
    }),
  ])

  const payload: AdminCategoryRow = {
    ...toCategoryDto(updated, totalEvents),
    totalEvents,
    activeBookings,
  }
  return ok({ category: payload })
}

/**
 * DELETE /api/admin/categories/[id] — refused while events are still assigned
 * to the category, otherwise permanent removal.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params

  const category = await db.category.findUnique({ where: { id } })
  if (!category) return fail('Category not found.', 404)

  const eventCount = await db.event.count({ where: { categoryId: id } })
  if (eventCount > 0) {
    return fail(
      `This category still has ${eventCount} events. Reassign them to another category first.`,
      409,
    )
  }

  await db.category.delete({ where: { id } })

  return ok({ message: 'Category deleted.' })
}
