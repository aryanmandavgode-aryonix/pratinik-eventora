import { NextRequest, NextResponse } from 'next/server'
import { ZodError, ZodType } from 'zod'
import { getCurrentUser, type SessionUser } from '@/lib/auth'

/**
 * Shared API utilities: a consistent response envelope, request validation,
 * IP extraction and route guards (authentication / admin authorization).
 *
 * Every API response follows:
 *   success: { ok: true,  data: T }
 *   failure: { ok: false, error: { message, details? } }
 */

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status })
}

export function fail(message: string, status = 400, details?: unknown): NextResponse {
  return NextResponse.json({ ok: false, error: { message, details } }, { status })
}

export type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; response: NextResponse }

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<ParseResult<T>> {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    return { success: false, response: fail('Invalid request body.', 400) }
  }
  try {
    const data = schema.parse(json)
    return { success: true, data }
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({
        path: issue.path.map(String).join('.'),
        message: issue.message,
      }))
      return { success: false, response: fail('Please fix the highlighted fields.', 422, details) }
    }
    return { success: false, response: fail('Invalid request payload.', 400) }
  }
}

/**
 * Best-effort client IP extraction for rate limiting.
 *
 * X-Forwarded-For can be spoofed by the client, so we take the LAST entry —
 * the address observed by the nearest trusted proxy — instead of the first
 * entry, which an attacker fully controls. Falls back to X-Real-IP (set by
 * the reverse proxy) and finally to 'local' (direct dev access).
 */
export function getIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    const entries = forwarded
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
    if (entries.length > 0) return entries[entries.length - 1]
  }
  return req.headers.get('x-real-ip')?.trim() || 'local'
}

export type Guard = { user: SessionUser; response?: never } | { user?: never; response: NextResponse }

export async function requireUser(): Promise<Guard> {
  const user = await getCurrentUser()
  if (!user) return { response: fail('You must be signed in to continue.', 401) }
  return { user }
}

export async function requireAdmin(): Promise<Guard> {
  const user = await getCurrentUser()
  if (!user) return { response: fail('You must be signed in to continue.', 401) }
  if (user.role !== 'ADMIN') return { response: fail('Administrator access is required for this action.', 403) }
  return { user }
}
