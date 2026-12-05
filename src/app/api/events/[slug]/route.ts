import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api-helpers'
import { toEventDto, toEventDto as mapEvent } from '@/lib/serialize'

/**
 * GET /api/events/[slug] — public event detail with related events.
 * Draft and archived events are hidden from the public API.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const event = await db.event.findUnique({
    where: { slug },
    include: { category: true },
  })

  if (!event || event.status === 'DRAFT' || event.status === 'ARCHIVED') {
    return fail('Event not found.', 404)
  }

  const related = await db.event.findMany({
    where: {
      status: 'PUBLISHED',
      date: { gte: new Date() },
      categoryId: event.categoryId,
      id: { not: event.id },
    },
    orderBy: { date: 'asc' },
    take: 3,
    include: { category: true },
  })

  return ok({ event: toEventDto(event), related: related.map(mapEvent) })
}
