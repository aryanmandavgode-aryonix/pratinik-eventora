/** Shared TypeScript contracts between the API layer and the client. */

export type UserRole = 'USER' | 'ADMIN'
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED'
export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'PENDING'

export interface PublicUser {
  id: string
  name: string
  email: string
  role: UserRole
  createdAt: string
}

export interface CategoryDto {
  id: string
  name: string
  slug: string
  description?: string | null
  icon: string
  color: string
  eventCount: number
}

export interface EventDto {
  id: string
  title: string
  slug: string
  description: string
  categoryId: string
  category: CategoryDto
  organizer: string
  venue: string
  city: string
  date: string
  endTime: string | null
  price: number
  capacity: number
  seatsBooked: number
  seatsAvailable: number
  status: EventStatus
  featured: boolean
  tags: string[]
  coverImage: string
  createdAt: string
  /** True when status is PUBLISHED, the event is in the future and seats remain. */
  registrationOpen: boolean
  soldOut: boolean
}

export interface EventsResponse {
  events: EventDto[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface EventMetaResponse {
  cities: string[]
  /** Number of upcoming PUBLISHED events (live stats, not a hardcoded figure). */
  upcomingEvents: number
  /** Number of PUBLISHED events, past and upcoming. */
  publishedEvents: number
  /** Seats booked across all PUBLISHED events. */
  totalSeatsBooked: number
}

export interface BookingDto {
  id: string
  reference: string
  quantity: number
  totalPrice: number
  status: BookingStatus
  cancelledAt: string | null
  createdAt: string
  event: EventDto
}

export interface BookingResponse {
  booking: BookingDto
}

export interface AdminStats {
  totalEvents: number
  publishedEvents: number
  draftEvents: number
  upcomingEvents: number
  totalRegistrations: number
  activeRegistrations: number
  cancelledRegistrations: number
  totalUsers: number
  totalBookingValue: number
  newsletterSubscribers: number
  upcomingEventList: Array<{
    id: string
    title: string
    slug: string
    city: string
    date: string
    seatsBooked: number
    capacity: number
    status: EventStatus
    coverImage: string
  }>
  recentRegistrations: Array<{
    id: string
    reference: string
    quantity: number
    totalPrice: number
    status: BookingStatus
    createdAt: string
    user: { id: string; name: string; email: string }
    event: { id: string; title: string; date: string; city: string }
  }>
  recentMessages: Array<{
    id: string
    name: string
    email: string
    subject: string
    message: string
    createdAt: string
  }>
}

export interface AdminEventRow extends EventDto {
  bookingCount: number
}

export interface AdminRegistrationsResponse {
  registrations: Array<
    BookingDto & {
      user: { id: string; name: string; email: string }
    }
  >
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface AdminUsersResponse {
  users: Array<
    PublicUser & {
      bookingCount: number
      cancelledCount: number
      totalSpent: number
    }
  >
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface AdminUserDetail {
  user: PublicUser
  bookings: BookingDto[]
}

export interface AdminCategoryRow extends CategoryDto {
  totalEvents: number
  activeBookings: number
}

export interface AdminMessageRow {
  id: string
  name: string
  email: string
  subject: string
  message: string
  handled: boolean
  createdAt: string
}

export type EventSortKey = 'date_asc' | 'trending' | 'price_asc' | 'price_desc' | 'newest'
export type EventDateFilter = 'any' | 'week' | 'month' | 'quarter'

export interface EventsQuery {
  q?: string
  category?: string
  city?: string
  date?: EventDateFilter
  sort?: EventSortKey
  featured?: boolean
  page?: number
  pageSize?: number
  limit?: number
}
