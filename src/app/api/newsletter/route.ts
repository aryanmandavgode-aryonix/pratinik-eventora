import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, getIp } from '@/lib/api-helpers'
import { newsletterSchema } from '@/lib/validation'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limit = rateLimit(`newsletter:${getIp(req)}`, 5, 60_000)
  if (!limit.allowed) {
    return fail(`Please wait ${limit.retryAfterSeconds}s before subscribing again.`, 429)
  }

  const parsed = await parseBody(req, newsletterSchema)
  if (!parsed.success) return parsed.response
  const { email } = parsed.data

  const existing = await db.newsletterSubscriber.findUnique({ where: { email } })
  if (existing) {
    return ok({
      alreadySubscribed: true,
      message: 'You are already on the list — see you at the next event.',
    })
  }

  await db.newsletterSubscriber.create({ data: { email } })
  return ok({
    alreadySubscribed: false,
    message: 'Subscribed! Event drops, early access and city picks are headed to your inbox.',
  })
}
