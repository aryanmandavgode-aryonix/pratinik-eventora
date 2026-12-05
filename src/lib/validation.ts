import { z } from 'zod'

/**
 * Application-layer validation schemas (Zod).
 * These enforce the enum-style value sets that the SQLite connector
 * cannot express natively (role, event status, booking status).
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, 'Email is too long.')
  .regex(EMAIL_REGEX, 'Please enter a valid email address.')

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.')

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60, 'Name is too long.'),
  email: emailSchema,
  password: passwordSchema,
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(72),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token.'),
  password: passwordSchema,
})

const dateStringSchema = z
  .string()
  .min(10, 'Please provide a valid date.')
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Please provide a valid date.')

/**
 * Cover images must be LOCAL paths served from /public (e.g. /images/x.jpg).
 * Arbitrary remote URLs are rejected so the Next.js image optimizer can never
 * be pointed at internal/attacker-chosen hosts (SSRF), and so every image
 * renders through the built-in optimizer without extra remotePatterns.
 */
export const coverImageSchema = z
  .string()
  .trim()
  .min(1, 'Cover image is required.')
  .max(500)
  .regex(/^\/[A-Za-z0-9._\-/]+$/, 'Use a local image path that starts with / (for example /images/hero-concert.jpg).')
  .refine((value) => !value.includes('..'), 'Cover image path cannot contain ".." segments.')
  .refine(
    (value) => /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(value),
    'Cover image must point to an image file (png, jpg, webp, avif or svg).',
  )

export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'] as const
export type EventStatusValue = (typeof EVENT_STATUSES)[number]

export const eventCreateSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters.').max(120, 'Title is too long.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens.')
    .min(3, 'Slug must be at least 3 characters.')
    .max(140, 'Slug is too long.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(30, 'Description must be at least 30 characters.')
    .max(6000, 'Description is too long.'),
  categoryId: z.string().trim().min(1, 'Please choose a category.'),
  organizer: z.string().trim().min(2, 'Organizer is required.').max(100, 'Organizer name is too long.'),
  venue: z.string().trim().min(3, 'Venue is required.').max(160, 'Venue is too long.'),
  city: z.string().trim().min(2, 'City is required.').max(80, 'City is too long.'),
  date: dateStringSchema,
  endTime: dateStringSchema.optional(),
  price: z.coerce
    .number({ message: 'Price must be a number.' })
    .min(0, 'Price cannot be negative.')
    .max(500000, 'Price is too high.'),
  capacity: z.coerce
    .number({ message: 'Capacity must be a number.' })
    .int('Capacity must be a whole number.')
    .min(2, 'Capacity must be at least 2 seats.')
    .max(200000, 'Capacity is too high.'),
  coverImage: coverImageSchema,
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).default('DRAFT'),
  featured: z.coerce.boolean().default(false),
  tags: z.string().trim().max(240, 'Tags are too long.').optional().default(''),
})

/**
 * Updates accept every event status — including ARCHIVED, which the admin
 * console's archive action sends. Creation is restricted above (new events
 * cannot start life archived).
 */
export const eventUpdateSchema = eventCreateSchema
  .partial()
  .extend({ status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED']).optional() })

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(40, 'Name is too long.'),
  description: z.string().trim().max(200, 'Description is too long.').optional(),
  icon: z.string().trim().min(1).max(40).default('Sparkles'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a hex value like #5425C7.')
    .default('#5425C7'),
})

export const categoryUpdateSchema = categorySchema.partial()

export const BOOKING_MAX_SEATS = 8

export const bookingSchema = z.object({
  quantity: z.coerce
    .number({ message: 'Quantity must be a number.' })
    .int('Quantity must be a whole number.')
    .min(1, 'Please select at least 1 seat.')
    .max(BOOKING_MAX_SEATS, `You can book at most ${BOOKING_MAX_SEATS} seats per registration.`),
})

export const newsletterSchema = z.object({
  email: emailSchema,
})

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60, 'Name is too long.'),
  email: emailSchema,
  subject: z.string().trim().min(3, 'Subject is required.').max(120, 'Subject is too long.'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(2000, 'Message is too long.'),
})

export const roleSchema = z.object({
  role: z.enum(['USER', 'ADMIN']),
})

export const adminRegistrationActionSchema = z.object({
  action: z.literal('cancel'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type EventCreateInput = z.infer<typeof eventCreateSchema>
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>
export type CategoryInput = z.infer<typeof categorySchema>
export type BookingInput = z.infer<typeof bookingSchema>
export type ContactInput = z.infer<typeof contactSchema>
