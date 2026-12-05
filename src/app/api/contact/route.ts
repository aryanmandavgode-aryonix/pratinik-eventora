import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import { contactSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`contact:${getIp(req)}`, 5, 60_000)
  if (!limit.allowed) {
    return fail(
      `Please wait ${limit.retryAfterSeconds}s before sending another message.`,
      429,
    )
  }

  const parsed = await parseBody(req, contactSchema)
  if (!parsed.success) return parsed.response
  const { name, email, subject, message } = parsed.data

  await db.contactMessage.create({ data: { name, email, subject, message } })

  return ok({
    message: 'Thanks for reaching out. The Eventora team will reply within one working day.',
  })
}
