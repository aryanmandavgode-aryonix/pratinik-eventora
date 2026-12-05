import { db } from '@/lib/db'
import { ok } from '@/lib/api-helpers'
import { toCategoryDto } from '@/lib/serialize'
import type { CategoryDto } from '@/lib/types'

/** GET /api/categories — public list with published upcoming event counts. */
export async function GET() {
  const categories = await db.category.findMany({
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: {
          events: {
            where: { status: 'PUBLISHED', date: { gte: new Date() } },
          },
        },
      },
    },
  })

  const payload: CategoryDto[] = categories.map((category) =>
    toCategoryDto(category, category._count.events),
  )
  return ok(payload)
}
