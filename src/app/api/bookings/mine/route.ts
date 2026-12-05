import { db } from '@/lib/db'
import { ok, requireUser } from '@/lib/api-helpers'
import { toBookingDto } from '@/lib/serialize'

/** GET /api/bookings/mine — the authenticated user's booking history. */
export async function GET() {
  const guard = await requireUser()
  if (guard.response) return guard.response
  const { user } = guard

  const bookings = await db.booking.findMany({
    where: { userId: user.id },
    include: { event: { include: { category: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return ok({ bookings: bookings.map(toBookingDto) })
}
