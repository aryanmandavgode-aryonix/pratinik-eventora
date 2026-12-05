import type { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import type { Category, Event } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { eventUpdateSchema } from '@/lib/validation'
import { toEventDto } from '@/lib/serialize'
import { TRANSACTION_OPTIONS } from '@/lib/tx'
import type { AdminEventRow } from '@/lib/types'

type AdminEventRowData = Event & { category: Category; _count: { bookings: number } }

function toAdminEventRow(row: AdminEventRowData): AdminEventRow {
  return { ...toEventDto(row), bookingCount: row._count.bookings }
}

/**
 * GET /api/admin/events/[id] — full detail for the management console.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params

  const event = await db.event.findUnique({
    where: { id },
    include: { category: true, _count: { select: { bookings: true } } },
  })
  if (!event) return fail('Event not found.', 404)

  return ok({ event: toAdminEventRow(event) })
}

/**
 * PATCH /api/admin/events/[id] — partial update of any event field.
 * Capacity can never drop below the seats already booked. When an event is
 * cancelled, every active (CONFIRMED / PENDING) registration is cancelled
 * with it in the same transaction.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params
  const parsed = await parseBody(req, eventUpdateSchema)
  if (!parsed.success) return parsed.response
  const body = parsed.data

  if (body.categoryId !== undefined) {
    const category = await db.category.findUnique({ where: { id: body.categoryId } })
    if (!category) return fail('Selected category was not found.', 400)
  }

  const current = await db.event.findUnique({ where: { id } })
  if (!current) return fail('Event not found.', 404)

  if (body.capacity !== undefined && body.capacity < current.seatsBooked) {
    return fail(`Capacity cannot be lower than the ${current.seatsBooked} seats already booked.`, 400)
  }

  const data: Prisma.EventUncheckedUpdateInput = {}
  if (body.title !== undefined) data.title = body.title
  if (body.description !== undefined) data.description = body.description
  if (body.categoryId !== undefined) data.categoryId = body.categoryId
  if (body.organizer !== undefined) data.organizer = body.organizer
  if (body.venue !== undefined) data.venue = body.venue
  if (body.city !== undefined) data.city = body.city
  if (body.date !== undefined) data.date = new Date(body.date)
  if (body.endTime !== undefined) data.endTime = new Date(body.endTime)
  if (body.price !== undefined) data.price = body.price
  if (body.capacity !== undefined) data.capacity = body.capacity
  if (body.coverImage !== undefined) data.coverImage = body.coverImage
  if (body.status !== undefined) data.status = body.status
  if (body.featured !== undefined) data.featured = body.featured
  if (body.tags !== undefined) data.tags = body.tags
  if (body.slug !== undefined && body.slug !== current.slug) {
    // Keep the requested slug but avoid colliding with a different event.
    let slug = body.slug
    for (let attempt = 2; attempt < 100; attempt++) {
      const clash = await db.event.findUnique({ where: { slug } })
      if (!clash || clash.id === id) break
      slug = `${body.slug}-${attempt}`
    }
    data.slug = slug
  }

  const include = { category: true, _count: { select: { bookings: true } } } as const

  const updated =
    body.status === 'CANCELLED'
      ? await db.$transaction(
          async (tx) => {
            const row = await tx.event.update({ where: { id }, data, include })
            await tx.booking.updateMany({
              where: { eventId: id, status: { in: ['CONFIRMED', 'PENDING'] } },
              data: { status: 'CANCELLED', cancelledAt: new Date() },
            })
            return row
          },
          TRANSACTION_OPTIONS,
        )
      : await db.event.update({ where: { id }, data, include })

  return ok({ event: toAdminEventRow(updated) })
}

/**
 * DELETE /api/admin/events/[id] — permanent removal.
 * Refused while active registrations exist; those must be cancelled or the
 * event archived instead.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params

  const event = await db.event.findUnique({ where: { id } })
  if (!event) return fail('Event not found.', 404)

  const activeBookings = await db.booking.count({
    where: { eventId: id, status: { in: ['CONFIRMED', 'PENDING'] } },
  })
  if (activeBookings > 0) {
    return fail(
      `This event has ${activeBookings} active registrations. Cancel them or archive the event instead.`,
      409,
    )
  }

  await db.event.delete({ where: { id } })

  return ok({ message: 'Event permanently deleted.' })
}
