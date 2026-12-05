import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import {
  verifyPassword,
  burnVerificationCycles,
  createSession,
  purgeExpiredSessions,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/auth'
import { loginSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`login:${getIp(req)}`, 10, 5 * 60_000)
  if (!limit.allowed) {
    return fail(
      `Too many login attempts. Please try again in ${limit.retryAfterSeconds}s.`,
      429,
    )
  }

  const parsed = await parseBody(req, loginSchema)
  if (!parsed.success) return parsed.response
  const { email, password } = parsed.data

  const user = await db.user.findUnique({ where: { email } })
  if (!user) {
    // Unknown account: still burn the same scrypt verification work so an
    // attacker cannot distinguish valid emails by response timing.
    burnVerificationCycles(password)
    return fail('Invalid email or password.', 401)
  }
  if (!verifyPassword(password, user.passwordHash)) {
    return fail('Invalid email or password.', 401)
  }

  void purgeExpiredSessions()
  const session = await createSession(user.id)
  const response = ok({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    },
  })
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt))
  return response
}
