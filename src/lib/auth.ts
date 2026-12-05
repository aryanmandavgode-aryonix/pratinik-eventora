import { cookies } from 'next/headers'
import { db } from '@/lib/db'

/**
 * Server-side authentication utilities.
 * - Passwords hashed with scrypt (node:crypto), stored as `salt:hash`.
 * - Sessions are opaque 64-hex tokens stored in the database and referenced
 *   by an HTTP-only, SameSite=Lax cookie. No secrets live on the client.
 */

export const SESSION_COOKIE = 'eventora_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export {
  hashPassword,
  verifyPassword,
  burnVerificationCycles,
  generateSessionToken,
  generateBookingReference,
} from '@/lib/password'

export interface SessionUser {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
  createdAt: Date
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const { generateSessionToken } = await import('@/lib/password')
  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await db.session.create({ data: { token, userId, expiresAt } })
  return { token, expiresAt }
}

/** Reads the session cookie and resolves the authenticated user (or null). */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  })
  if (!session) return null
  if (session.expiresAt.getTime() < Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined)
    return null
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role === 'ADMIN' ? 'ADMIN' : 'USER',
    createdAt: session.user.createdAt,
  }
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token) {
    await db.session.deleteMany({ where: { token } }).catch(() => undefined)
  }
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  }
}

export function clearedCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  }
}

/** Opportunistic cleanup of expired sessions (called on login). */
export async function purgeExpiredSessions(): Promise<void> {
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => undefined)
}
