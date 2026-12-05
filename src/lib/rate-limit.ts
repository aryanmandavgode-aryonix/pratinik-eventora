/**
 * Lightweight in-memory sliding-window rate limiter for sensitive endpoints
 * (login, register, password reset, booking, newsletter, contact).
 * Per-process; suitable for this single-node deployment.
 */

const buckets = new Map<string, number[]>()

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

export function rateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const timestamps = (buckets.get(key) ?? []).filter((t) => now - t < windowMs)

  if (timestamps.length >= max) {
    buckets.set(key, timestamps)
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - timestamps[0])) / 1000))
    return { allowed: false, retryAfterSeconds }
  }

  timestamps.push(now)
  buckets.set(key, timestamps)

  // Opportunistic sweep to keep memory bounded.
  if (buckets.size > 5000) {
    const cutoff = now - 60 * 60 * 1000
    for (const [k, v] of buckets) {
      if (v.every((t) => t < cutoff)) buckets.delete(k)
    }
  }

  return { allowed: true, retryAfterSeconds: 0 }
}
