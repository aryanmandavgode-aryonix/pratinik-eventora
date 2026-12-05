import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { ok, fail, parseBody, requireAdmin } from '@/lib/api-helpers'
import { roleSchema } from '@/lib/validation'
import { toBookingDto } from '@/lib/serialize'
import type { AdminUserDetail, PublicUser } from '@/lib/types'

function toPublicUser(user: { id: string; name: string; email: string; role: string; createdAt: Date }): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
    createdAt: user.createdAt.toISOString(),
  }
}

/**
 * GET /api/admin/users/[id] — user profile with their full booking history.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user
  void adminUser

  const { id } = await params

  const user = await db.user.findUnique({
    where: { id },
    include: {
      bookings: {
        orderBy: { createdAt: 'desc' },
        include: { event: { include: { category: true } } },
      },
    },
  })
  if (!user) return fail('User not found.', 404)

  const payload: AdminUserDetail = {
    user: toPublicUser(user),
    bookings: user.bookings.map(toBookingDto),
  }
  return ok(payload)
}

/**
 * PATCH /api/admin/users/[id] — promote or demote a user.
 * An administrator cannot change their own role and the last remaining
 * administrator can never be demoted.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const adminUser = guard.user

  const { id } = await params
  const parsed = await parseBody(req, roleSchema)
  if (!parsed.success) return parsed.response
  const newRole = parsed.data.role

  const target = await db.user.findUnique({ where: { id } })
  if (!target) return fail('User not found.', 404)

  if (target.id === adminUser.id) {
    return fail('You cannot change your own role.', 403)
  }

  const demoting = target.role === 'ADMIN' && newRole === 'USER'
  if (demoting) {
    const otherAdmins = await db.user.count({ where: { role: 'ADMIN', id: { not: target.id } } })
    if (otherAdmins === 0) {
      return fail('Cannot demote the last remaining administrator.', 400)
    }
  }

  const updated = await db.user.update({
    where: { id },
    data: { role: newRole },
  })

  return ok({ user: toPublicUser(updated) })
}
