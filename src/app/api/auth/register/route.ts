import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import { hashPassword, createSession, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth'
import { registerSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`register:${getIp(req)}`, 8, 15 * 60_000)
  if (!limit.allowed) {
    return fail(
      `Too many registration attempts. Please try again in ${limit.retryAfterSeconds}s.`,
      429,
    )
  }

  const parsed = await parseBody(req, registerSchema)
  if (!parsed.success) return parsed.response
  const { name, email, password } = parsed.data

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) {
    return fail('An account with this email already exists. Try logging in instead.', 409)
  }

  // Role is fixed server-side and can never be set from the client.
  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'USER',
    },
  })

  const session = await createSession(user.id)
  const response = ok(
    {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
    },
    201,
  )
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt))
  return response
}
