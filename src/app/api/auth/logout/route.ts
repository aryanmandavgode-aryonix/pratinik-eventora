import { NextResponse } from 'next/server'
import { ok } from '@/lib/api-helpers'
import { destroyCurrentSession, SESSION_COOKIE, clearedCookieOptions } from '@/lib/auth'

export async function POST() {
  await destroyCurrentSession()
  const response = ok({ message: 'You have been logged out.' })
  response.cookies.set(SESSION_COOKIE, '', clearedCookieOptions())
  return response
}
