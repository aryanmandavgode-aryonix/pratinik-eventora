import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, requireAdmin } from '@/lib/api-helpers'
import { normalizeBookingStatus, normalizeEventStatus } from '@/lib/serialize'
import type { AdminStats } from '@/lib/types'

/**
 * GET /api/admin/stats — dashboard overview for administrators.
 * All independent aggregates run concurrently via Promise.all.
 */
export async function GET(_req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const now = new Date()

  const [
    totalEvents,
    publishedEvents,
    draftEvents,
    upcomingEvents,
    totalRegistrations,
    activeRegistrations,
    cancelledRegistrations,
    totalUsers,
    newsletterSubscribers,
    confirmedValue,
    upcomingRows,
    recentBookings,
    recentMessages,
  ] = await Promise.all([
    db.event.count(),
    db.event.count({ where: { status: 'PUBLISHED' } }),
    db.event.count({ where: { status: 'DRAFT' } }),
    db.event.count({ where: { status: 'PUBLISHED', date: { gte: now } } }),
    db.booking.count(),
    db.booking.count({ where: { status: { in: ['CONFIRMED', 'PENDING'] } } }),
    db.booking.count({ where: { status: 'CANCELLED' } }),
    db.user.count(),
    db.newsletterSubscriber.count(),
    db.booking.aggregate({
      _sum: { totalPrice: true },
      where: { status: 'CONFIRMED' },
    }),
    db.event.findMany({
      where: { status: 'PUBLISHED', date: { gte: now } },
      orderBy: { date: 'asc' },
      take: 5,
    }),
    db.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        user: { select: { id: true, name: true, email: true } },
        event: { select: { id: true, title: true, date: true, city: true } },
      },
    }),
    db.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
  ])

  const payload: AdminStats = {
    totalEvents,
    publishedEvents,
    draftEvents,
    upcomingEvents,
    totalRegistrations,
    activeRegistrations,
    cancelledRegistrations,
    totalUsers,
    newsletterSubscribers,
    totalBookingValue: confirmedValue._sum.totalPrice ?? 0,
    upcomingEventList: upcomingRows.map((event) => ({
      id: event.id,
      title: event.title,
      slug: event.slug,
      city: event.city,
      date: event.date.toISOString(),
      seatsBooked: event.seatsBooked,
      capacity: event.capacity,
      status: normalizeEventStatus(event.status),
      coverImage: event.coverImage,
    })),
    recentRegistrations: recentBookings.map((booking) => ({
      id: booking.id,
      reference: booking.reference,
      quantity: booking.quantity,
      totalPrice: booking.totalPrice,
      status: normalizeBookingStatus(booking.status),
      createdAt: booking.createdAt.toISOString(),
      user: {
        id: booking.user.id,
        name: booking.user.name,
        email: booking.user.email,
      },
      event: {
        id: booking.event.id,
        title: booking.event.title,
        date: booking.event.date.toISOString(),
        city: booking.event.city,
      },
    })),
    recentMessages: recentMessages.map((message) => ({
      id: message.id,
      name: message.name,
      email: message.email,
      subject: message.subject,
      message: message.message,
      createdAt: message.createdAt.toISOString(),
    })),
  }

  return ok(payload)
}
