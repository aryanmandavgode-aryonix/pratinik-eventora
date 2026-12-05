import type { Booking, Category, Event } from '@prisma/client'
import type { BookingDto, BookingStatus, CategoryDto, EventDto, EventStatus } from '@/lib/types'

/**
 * Consistent Prisma-row → API DTO mappers shared by public and admin routes.
 */

export type EventWithCategory = Event & { category: Category }
export type BookingWithEvent = Booking & { event: EventWithCategory }

export function normalizeEventStatus(status: string): EventStatus {
  return status === 'PUBLISHED' || status === 'CANCELLED' || status === 'ARCHIVED' ? status : 'DRAFT'
}

export function normalizeBookingStatus(status: string): BookingStatus {
  return status === 'CANCELLED' || status === 'PENDING' ? status : 'CONFIRMED'
}

export function toCategoryDto(category: Category, eventCount = 0): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    icon: category.icon,
    color: category.color,
    eventCount,
  }
}

export function toEventDto(event: EventWithCategory): EventDto {
  const seatsAvailable = Math.max(0, event.capacity - event.seatsBooked)
  const isUpcoming = event.date.getTime() > Date.now()
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
    categoryId: event.categoryId,
    category: toCategoryDto(event.category),
    organizer: event.organizer,
    venue: event.venue,
    city: event.city,
    date: event.date.toISOString(),
    endTime: event.endTime ? event.endTime.toISOString() : null,
    price: event.price,
    capacity: event.capacity,
    seatsBooked: event.seatsBooked,
    seatsAvailable,
    status: normalizeEventStatus(event.status),
    featured: event.featured,
    tags: event.tags
      ? event.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
      : [],
    coverImage: event.coverImage,
    createdAt: event.createdAt.toISOString(),
    registrationOpen: event.status === 'PUBLISHED' && isUpcoming && seatsAvailable > 0,
    soldOut: seatsAvailable <= 0,
  }
}

export function toBookingDto(booking: BookingWithEvent): BookingDto {
  return {
    id: booking.id,
    reference: booking.reference,
    quantity: booking.quantity,
    totalPrice: booking.totalPrice,
    status: normalizeBookingStatus(booking.status),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    createdAt: booking.createdAt.toISOString(),
    event: toEventDto(booking.event),
  }
}
