import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { adminRegistrationActionSchema } from '@/lib/validation'
import { toBookingDto } from '@/lib/serialize'
import { TRANSACTION_OPTIONS } from '@/lib/tx'

/**
 * PATCH /api/admin/registrations/[id] — admin-side cancellation.
 * { "action": "cancel" } marks the booking CANCELLED and releases its seats
 * back to the event inside a single transaction.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params
  const parsed = await parseBody(req, adminRegistrationActionSchema)
  if (!parsed.success) return parsed.response

  const booking = await db.booking.findUnique({
    where: { id },
    include: { event: { include: { category: true } } },
  })
  if (!booking) return fail('Booking not found.', 404)
  if (booking.status === 'CANCELLED') {
    return fail('This registration is already cancelled.', 409)
  }
  if (booking.event.date.getTime() <= Date.now()) {
    return fail('This event has already ended, so the registration can no longer be cancelled.', 409)
  }

  await db.$transaction(
    async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      })
      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsBooked: { decrement: booking.quantity } },
      })
    },
    TRANSACTION_OPTIONS,
  )

  // Re-read after the transaction so the response reflects the released seats.
  const updated = await db.booking.findUnique({
    where: { id: booking.id },
    include: { event: { include: { category: true } } },
  })

  return ok({ booking: toBookingDto(updated ?? booking) })
}
