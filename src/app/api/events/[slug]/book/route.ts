import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp, requireUser } from '@/lib/api-helpers'
import { generateBookingReference } from '@/lib/auth'
import { bookingSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'
import { toBookingDto } from '@/lib/serialize'
import { TRANSACTION_OPTIONS, isTransientTxError, withTxRetry } from '@/lib/tx'

class BookingError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/**
 * POST /api/events/[slug]/book — register for an event.
 *
 * Concurrency-safe capacity check: the entire read-validate-write runs inside
 * a single Prisma interactive transaction. With SQLite, write transactions are
 * serialized at the engine level, so two simultaneous bookings cannot both
 * claim the last seat (and the same pattern holds on PostgreSQL via row locks).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const guard = await requireUser()
  if (guard.response) return guard.response
  const { user } = guard

  const limit = rateLimit(`book:${getIp(req)}`, 10, 60_000)
  if (!limit.allowed) {
    return fail(`Too many booking attempts. Please try again in ${limit.retryAfterSeconds}s.`, 429)
  }

  const { slug } = await params
  const parsed = await parseBody(req, bookingSchema)
  if (!parsed.success) return parsed.response
  const quantity = parsed.data.quantity

  try {
    const created = await withTxRetry(() =>
      db.$transaction(
        async (tx) => {
          const event = await tx.event.findUnique({ where: { slug } })
          if (!event || event.status !== 'PUBLISHED') {
            throw new BookingError(
              event?.status === 'CANCELLED'
                ? 'This event has been cancelled by the organizer.'
                : 'This event is not open for registration.',
              event?.status === 'CANCELLED' ? 409 : 404,
            )
          }
          if (event.date.getTime() <= Date.now()) {
            throw new BookingError('This event has already taken place.', 409)
          }

          const existing = await tx.booking.findFirst({
            where: {
              userId: user.id,
              eventId: event.id,
              status: { in: ['CONFIRMED', 'PENDING'] },
            },
          })
          if (existing) {
            throw new BookingError(
              `You already hold an active registration for this event (ref ${existing.reference}).`,
              409,
            )
          }

          const seatsAvailable = event.capacity - event.seatsBooked
          if (seatsAvailable <= 0) {
            throw new BookingError('This event is sold out.', 409)
          }
          if (quantity > seatsAvailable) {
            throw new BookingError(
              seatsAvailable === 1
                ? 'Only 1 seat remains for this event.'
                : `Only ${seatsAvailable} seats remain for this event.`,
              409,
            )
          }

          let reference = generateBookingReference()
          for (let attempt = 0; attempt < 5; attempt++) {
            const clash = await tx.booking.findUnique({ where: { reference } })
            if (!clash) break
            reference = generateBookingReference()
          }

          const booking = await tx.booking.create({
            data: {
              reference,
              userId: user.id,
              eventId: event.id,
              quantity,
              totalPrice: quantity * event.price,
              status: 'CONFIRMED',
            },
            include: { event: { include: { category: true } } },
          })

          await tx.event.update({
            where: { id: event.id },
            data: { seatsBooked: { increment: quantity } },
          })

          return booking
        },
        TRANSACTION_OPTIONS,
      ),
    )

    // Re-read after the transaction so the response reflects the updated seat count.
    const fresh = await db.booking.findUnique({
      where: { id: created.id },
      include: { event: { include: { category: true } } },
    })

    return ok({ booking: toBookingDto(fresh ?? created) }, 201)
  } catch (error) {
    if (error instanceof BookingError) return fail(error.message, error.status)
    if (isTransientTxError(error)) {
      // Extreme contention even after retries — respond cleanly instead of a raw 500.
      return fail(
        'The server is handling unusually high demand. Please try again in a moment.',
        503,
      )
    }
    throw error
  }
}
