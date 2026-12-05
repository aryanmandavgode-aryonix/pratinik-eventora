import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import { hashPassword } from '@/lib/auth'
import { resetPasswordSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`reset:${getIp(req)}`, 10, 15 * 60_000)
  if (!limit.allowed) {
    return fail(
      `Too many attempts. Please try again in ${limit.retryAfterSeconds}s.`,
      429,
    )
  }

  const parsed = await parseBody(req, resetPasswordSchema)
  if (!parsed.success) return parsed.response
  const { token, password } = parsed.data

  const record = await db.passwordResetToken.findUnique({ where: { token } })
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return fail('This reset link is invalid or has expired. Please request a new one.', 400)
  }

  // Atomically claim the token: the update only lands when the token is still
  // unused, so two concurrent submissions can never both reset the password.
  const claimed = await db.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  })
  if (claimed.count !== 1) {
    return fail('This reset link has already been used. Please request a new one.', 400)
  }

  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash: hashPassword(password) },
    }),
    // Revoke every existing session for safety after a password change.
    db.session.deleteMany({ where: { userId: record.userId } }),
  ])

  return ok({ message: 'Password updated. You can now log in with your new password.' })
}
