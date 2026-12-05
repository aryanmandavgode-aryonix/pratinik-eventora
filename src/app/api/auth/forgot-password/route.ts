import { NextRequest } from 'next/server'
import { randomBytes } from 'crypto'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import { forgotPasswordSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`forgot:${getIp(req)}`, 5, 15 * 60_000)
  if (!limit.allowed) {
    return fail(
      `Too many reset requests. Please try again in ${limit.retryAfterSeconds}s.`,
      429,
    )
  }

  const parsed = await parseBody(req, forgotPasswordSchema)
  if (!parsed.success) return parsed.response
  const { email } = parsed.data

  const genericMessage =
    'If an account exists for this email, a password reset link has been generated. The link expires in 15 minutes.'

  const user = await db.user.findUnique({ where: { email } })
  if (!user) {
    // Do not reveal whether the account exists.
    return ok({ message: genericMessage })
  }

  // Invalidate any previous reset tokens, then issue a fresh one (15 min TTL).
  await db.passwordResetToken.deleteMany({ where: { userId: user.id } })
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  await db.passwordResetToken.create({ data: { token, userId: user.id, expiresAt } })

  // Opportunistic hygiene: purge expired tokens so the table stays bounded.
  void db.passwordResetToken
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch(() => undefined)

  // NOTE: This environment has no email provider configured, so the token is
  // returned in development only to keep the reset flow testable end-to-end.
  // In production you would email a link like /reset-password?token=<token>.
  const devToken = process.env.NODE_ENV === 'production' ? undefined : token

  return ok({ message: genericMessage, devToken })
}
