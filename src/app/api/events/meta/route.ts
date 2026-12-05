import { db } from '@/lib/db'
import { ok } from '@/lib/api-helpers'
import type { EventMetaResponse } from '@/lib/types'

/**
 * GET /api/events/meta — public discovery metadata and live platform stats.
 * Everything returned is computed from real database records:
 *  - cities: distinct cities that currently have upcoming published events
 *  - upcomingEvents: number of upcoming PUBLISHED events
 *  - publishedEvents: number of PUBLISHED events, past and upcoming
 *  - totalSeatsBooked: seats booked across all PUBLISHED events
 */
export async function GET() {
  const now = new Date()
  const upcomingFilter = { status: 'PUBLISHED' as const, date: { gte: now } }

  const [rows, upcomingEvents, publishedEvents, publishedAgg] = await Promise.all([
    db.event.findMany({
      where: upcomingFilter,
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    }),
    db.event.count({ where: upcomingFilter }),
    db.event.count({ where: { status: 'PUBLISHED' } }),
    db.event.aggregate({ where: { status: 'PUBLISHED' }, _sum: { seatsBooked: true } }),
  ])

  const payload: EventMetaResponse = {
    cities: rows.map((row) => row.city),
    upcomingEvents,
    publishedEvents,
    totalSeatsBooked: publishedAgg._sum.seatsBooked ?? 0,
  }
  return ok(payload)
}
