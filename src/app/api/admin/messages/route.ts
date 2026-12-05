import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, requireAdmin } from '@/lib/api-helpers'
import type { AdminMessageRow } from '@/lib/types'

/**
 * GET /api/admin/messages — the 20 latest contact form submissions.
 */
export async function GET(_req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const messages = await db.contactMessage.findMany({
    orderBy: { createdAt: 'desc' },
    take: 20,
  })

  const payload: AdminMessageRow[] = messages.map((message) => ({
    id: message.id,
    name: message.name,
    email: message.email,
    subject: message.subject,
    message: message.message,
    handled: message.handled,
    createdAt: message.createdAt.toISOString(),
  }))

  return ok({ messages: payload })
}
