import { randomBytes, scryptSync, timingSafeEqual } from 'crypto'

/**
 * Pure crypto helpers (no framework imports) so scripts and API routes share
 * the exact same hashing logic.
 */

const SCRYPT_KEYLEN = 64

/**
 * Hash of a throwaway password, computed once at module load. Verifying
 * against it when a login attempt references a non-existent account keeps
 * response timing constant, preventing user-enumeration via timing analysis.
 */
const DUMMY_HASH = hashPassword('timing-equalizer-not-a-real-password')

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(password, salt, SCRYPT_KEYLEN)
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex')
}

/** Constant-work verification against a throwaway hash (anti-timing probe). */
export function burnVerificationCycles(password: string): void {
  verifyPassword(password, DUMMY_HASH)
}

/** Unambiguous booking reference, e.g. EV-7QK2MX. */
export function generateBookingReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(6)
  let ref = ''
  for (const byte of bytes) ref += alphabet[byte % alphabet.length]
  return `EV-${ref}`
}
